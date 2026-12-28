import { readdir, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import { app } from "electron";
import { z } from "zod";
import { isPermanentRefusal } from "@main/api/api-error";
import { UNSUPPORTED, type ContractApi } from "@main/api/contract.api";
import {
  hasJournal,
  interviewFileKey,
  journalUploaded,
  markJournalUploaded,
  readJournal,
  record,
  reopenJournal,
  type InterviewScope,
} from "@main/journal/event-journal";
import { protectedFile } from "@main/platform/protected-file";
import { logger } from "@main/platform/logger";
import { listEvidence } from "./evidence-store";

const scopeSchema = z.strictObject({
  interviewId: z.string(),
  sessionId: z.string(),
  userId: z.string(),
});
const directory = () => join(app.getPath("userData"), "review");
const reviewFile = (key: string) => protectedFile(join(directory(), `${key}.enc`));
const REVIEW_RETRY_MS = 5 * 60_000;
const RETENTION_MS = 7 * 24 * 60 * 60_000;
const evidenceDirectory = () => join(app.getPath("userData"), "evidence");

export const createReviewUploads = (contract: ContractApi) => {
  const queued = new Map<string, { scope: InterviewScope; createdAt: number }>();
  const sending = new Set<string>();
  const retryAfter = new Map<string, number>();
  // Written to since their upload began.
  const reopened = new Set<string>();

  const prune = async (): Promise<void> => {
    const paths = [directory(), evidenceDirectory()];
    for (const root of paths) {
      for (const name of await readdir(root).catch(() => [])) {
        if (!/^[a-f0-9]{64}(\.enc)?$/.test(name)) continue;
        const key = name.slice(0, 64);
        if (sending.has(key)) continue;
        const path = join(root, name);
        const details = await stat(path).catch(() => null);
        const createdAt = queued.get(key)?.createdAt ?? details?.mtimeMs;
        if (sending.has(key) || createdAt === undefined || Date.now() - createdAt < RETENTION_MS)
          continue;
        await rm(path, { force: true, recursive: root === paths[1] });
        if (root === paths[0]) {
          queued.delete(key);
          retryAfter.delete(key);
        }
        record({ type: "interview.reviewExpired" });
      }
    }
  };

  const send = async (scope: InterviewScope, isActive: () => boolean) => {
    const key = interviewFileKey(scope);
    const now = Date.now();
    const job = queued.get(key);
    if (
      !job ||
      now - job.createdAt >= RETENTION_MS ||
      !isActive() ||
      sending.has(key) ||
      (retryAfter.get(key) ?? 0) > now
    )
      return;
    sending.add(key);
    reopened.delete(key);
    try {
      const results = await Promise.allSettled([
        (async () => {
          if (await journalUploaded(scope)) return true;
          const lines = await readJournal(scope);
          if (!lines) return true;
          if (!isActive()) return null;
          if ((await contract.uploadJournal(scope, lines)) === UNSUPPORTED) return false;
          await markJournalUploaded(scope);
          if (reopened.has(key)) await reopenJournal(scope);
          return true;
        })(),
        (async () => {
          for (const frame of await listEvidence(scope)) {
            const jpeg = await frame.read();
            if (!isActive()) return null;
            if (!jpeg) continue;
            if ((await contract.uploadEvidence(scope.sessionId, frame.name, jpeg)) === UNSUPPORTED)
              return false;
            await frame.remove();
          }
          return true;
        })(),
      ]);
      for (const result of results) {
        if (result.status === "rejected")
          logger.warn("Review artifact upload failed", result.reason);
      }
      if (reopened.has(key)) return;
      if (results.every((result) => result.status === "fulfilled" && result.value)) {
        await reviewFile(key).remove();
        queued.delete(key);
        retryAfter.delete(key);
        record({ type: "interview.reviewUploaded" });
      } else {
        const terminal = results.every((result) =>
          result.status === "fulfilled" ? result.value !== null : isPermanentRefusal(result.reason),
        );
        retryAfter.set(key, terminal ? Number.POSITIVE_INFINITY : Date.now() + REVIEW_RETRY_MS);
      }
    } finally {
      sending.delete(key);
    }
  };

  const enqueue = async (
    { userId, sessionId, interviewId }: InterviewScope,
    isActive: () => boolean,
  ): Promise<void> => {
    const scope = { userId, sessionId, interviewId };
    const key = interviewFileKey(scope);
    // A job already waiting keeps its age, and with it the date its pictures are deleted.
    const waiting = await stat(join(directory(), `${key}.enc`)).catch(() => null);
    const createdAt = queued.get(key)?.createdAt ?? waiting?.mtimeMs ?? Date.now();
    queued.set(key, { scope, createdAt });
    if (
      !waiting &&
      !(await reviewFile(key)
        .write(JSON.stringify(scope))
        .catch((error: unknown) => {
          logger.warn("Review job could not be saved", error);
          return false;
        }))
    )
      logger.warn("Review job will be retried while the app remains open");
    await send(scope, isActive);
  };

  return {
    prune,
    enqueue,

    // Sends an interview's journal again with what was added after it closed.
    sendAgain: async (scope: InterviewScope, isActive: () => boolean): Promise<void> => {
      if (!(await hasJournal(scope))) return;
      const key = interviewFileKey(scope);
      reopened.add(key);
      retryAfter.delete(key);
      await reopenJournal(scope);
      await enqueue(scope, isActive);
    },

    resume: async (userId: string, isActive: () => boolean): Promise<void> => {
      for (const name of await readdir(directory()).catch((): string[] => [])) {
        if (!/^[a-f0-9]{64}\.enc$/.test(name)) continue;
        const key = name.slice(0, -4);
        if (queued.has(key)) continue;
        const text = await reviewFile(key).read();
        if (!text) continue;
        try {
          const scope = scopeSchema.parse(JSON.parse(text));
          if (interviewFileKey(scope) !== key) continue;
          const details = await stat(join(directory(), name));
          queued.set(key, { scope, createdAt: details.mtimeMs });
        } catch (error) {
          logger.warn("Invalid saved review job", error);
        }
      }
      for (const { scope } of queued.values()) {
        if (!isActive()) return;
        if (scope.userId === userId) await send(scope, isActive);
      }
    },
  };
};

export type ReviewUploads = ReturnType<typeof createReviewUploads>;
