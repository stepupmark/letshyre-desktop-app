import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { app } from "electron";
import { z } from "zod";
import { UNSUPPORTED, type ContractApi } from "@main/api/contract.api";
import {
  interviewFileKey,
  journalUploaded,
  markJournalUploaded,
  readJournal,
  record,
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

export const createReviewUploads = (contract: ContractApi) => {
  const queued = new Map<string, InterviewScope>();
  const sending = new Set<string>();
  const retryAfter = new Map<string, number>();

  const send = async (scope: InterviewScope, isActive: () => boolean) => {
    const key = interviewFileKey(scope);
    if (!isActive() || sending.has(key) || (retryAfter.get(key) ?? 0) > Date.now()) return;
    sending.add(key);
    try {
      const results = await Promise.allSettled([
        (async () => {
          if (await journalUploaded(scope)) return true;
          const lines = await readJournal(scope);
          if (!lines) return true;
          if (!isActive() || (await contract.uploadJournal(scope, lines)) === UNSUPPORTED)
            return false;
          await markJournalUploaded(scope);
          return true;
        })(),
        (async () => {
          for (const frame of await listEvidence(scope)) {
            const jpeg = await frame.read();
            if (!isActive()) return false;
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
      if (results.every((result) => result.status === "fulfilled" && result.value)) {
        await reviewFile(key).remove();
        queued.delete(key);
        retryAfter.delete(key);
        record({ type: "interview.reviewUploaded" });
      } else retryAfter.set(key, Date.now() + REVIEW_RETRY_MS);
    } finally {
      sending.delete(key);
    }
  };

  return {
    enqueue: async (
      { userId, sessionId, interviewId }: InterviewScope,
      isActive: () => boolean,
    ): Promise<void> => {
      const scope = { userId, sessionId, interviewId };
      const key = interviewFileKey(scope);
      queued.set(key, scope);
      if (
        !(await reviewFile(key)
          .write(JSON.stringify(scope))
          .catch((error: unknown) => {
            logger.warn("Review job could not be saved", error);
            return false;
          }))
      )
        logger.warn("Review job will be retried while the app remains open");
      await send(scope, isActive);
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
          if (interviewFileKey(scope) === key) queued.set(key, scope);
        } catch (error) {
          logger.warn("Invalid saved review job", error);
        }
      }
      for (const scope of queued.values()) {
        if (!isActive()) return;
        if (scope.userId === userId) await send(scope, isActive);
      }
    },
  };
};

export type ReviewUploads = ReturnType<typeof createReviewUploads>;
