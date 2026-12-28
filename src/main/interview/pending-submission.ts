import { rm, stat } from "node:fs/promises";
import { join } from "node:path";
import { app } from "electron";
import { z } from "zod";
import { TERMINATION_REASONS } from "@shared/interview/termination";
import type { InterviewApi } from "@main/api/interview.api";
import { httpStatus, isNoReply, isPermanentRefusal, retryAfterMs } from "@main/api/api-error";
import { VIOLATION_CODES } from "@shared/interview/violation-policy";
import { record } from "@main/journal/event-journal";
import { logger } from "@main/platform/logger";
import { protectedFile } from "@main/platform/protected-file";

const pendingSchema = z.strictObject({
  userId: z.string(),
  interviewId: z.string(),
  sessionId: z.string(),
  reason: z.enum(TERMINATION_REASONS),
  draft: z.string(),
  retryAfter: z.number().optional(),
  storedAt: z.number().optional(),
  refused: z.boolean().optional(),
  voice: z
    .strictObject({
      audio: z.base64(),
      mimeType: z.string(),
      questionNumber: z.number().int().positive(),
    })
    .optional(),
  violation: z
    .strictObject({
      code: z.enum(VIOLATION_CODES),
      apps: z.array(z.string()),
    })
    .optional(),
});

export type PendingSubmission = z.infer<typeof pendingSchema>;

// Submissions the server has not taken yet, one per interview, kept so the candidate can
// leave the lockdown and each is sent at the next sign-in.
const vaultPath = () => join(app.getPath("userData"), "pending-submission.enc");
const vault = () => protectedFile(vaultPath());
const RETENTION_MS = 7 * 24 * 60 * 60_000;
const expired = (entry: PendingSubmission): boolean =>
  entry.storedAt !== undefined && Date.now() - entry.storedAt >= RETENTION_MS;

// The first build kept a single entry rather than a list.
const storedSchema = z.union([z.array(pendingSchema), pendingSchema.transform((entry) => [entry])]);

const volatile = new Map<string, PendingSubmission | null>();
export const hasUnsavedSubmission = (userId: string): boolean =>
  [...volatile.values()].some((entry) => entry?.userId === userId && !expired(entry));

const keyOf = ({ userId, sessionId }: PendingSubmission): string =>
  JSON.stringify([userId, sessionId]);

const parseStored = (text: string): PendingSubmission[] | null => {
  try {
    return storedSchema.parse(JSON.parse(text));
  } catch {
    return null;
  }
};

const readDisk = async (): Promise<PendingSubmission[]> => {
  const text = await vault().read(true);
  if (!text) return [];
  const entries = parseStored(text);
  if (!entries) {
    await vault().setAside();
    return [];
  }
  if (entries.every((entry) => entry.storedAt !== undefined)) return entries;
  const { mtimeMs } = await stat(vaultPath());
  return entries.map((entry) => ({ ...entry, storedAt: entry.storedAt ?? mtimeMs }));
};

const overlay = (disk: PendingSubmission[]): PendingSubmission[] => {
  const entries = new Map(disk.map((entry) => [keyOf(entry), entry]));
  for (const [key, entry] of volatile) {
    if (entry) entries.set(key, entry);
    else entries.delete(key);
  }
  return [...entries.values()];
};

let queue: Promise<unknown> = Promise.resolve();
const update = (change?: { key: string; entry: PendingSubmission | null }): Promise<boolean> => {
  const next = queue.then(async () => {
    if (change) volatile.set(change.key, change.entry);
    try {
      const disk = await readDisk();
      const entries = overlay(disk).filter((entry) => !expired(entry));
      if (!change && !volatile.size && disk.length === entries.length) return true;
      if (entries.length) {
        if (!(await vault().write(JSON.stringify(entries)))) return false;
      } else await vault().remove();
      volatile.clear();
      return true;
    } catch (error) {
      logger.warn("Pending submission could not be written to disk", error);
      return false;
    }
  });
  queue = next.catch(() => undefined);
  return next;
};

export const savePendingSubmission = (entry: PendingSubmission): Promise<boolean> =>
  update({ key: keyOf(entry), entry: { ...entry, storedAt: entry.storedAt ?? Date.now() } });

export const clearPendingSubmission = (userId: string, sessionId: string): Promise<boolean> =>
  update({ key: JSON.stringify([userId, sessionId]), entry: null });

export const prunePendingSubmissions = async (): Promise<void> => {
  await update();
  const damaged = `${vaultPath()}.corrupt`;
  const info = await stat(damaged).catch(() => null);
  if (info && Date.now() - info.mtimeMs >= RETENTION_MS) await rm(damaged, { force: true });
};

const sending = new Set<string>();
const retryAt = new Map<string, number>();
const failures = new Map<string, number>();
const RETRY_BASE_MS = 30_000;
const RETRY_CAP_MS = 30 * 60_000;

// Longer each time, and spread out so every waiting app does not come back at once.
const backOff = (key: string): number => {
  const failed = failures.get(key) ?? 0;
  failures.set(key, failed + 1);
  return Math.min(RETRY_BASE_MS * 2 ** failed, RETRY_CAP_MS) * (1 + Math.random() / 4);
};

export const sendPendingSubmission = async (
  api: InterviewApi,
  userId: string,
  isActive: () => boolean = () => true,
  onSent?: (entry: PendingSubmission) => Promise<void>,
): Promise<void> => {
  await queue;
  const disk = await readDisk().catch((error: unknown) => {
    logger.warn("Pending submissions could not be read", error);
    return [];
  });
  const mine = overlay(disk).filter((entry) => entry.userId === userId && !expired(entry));
  for (const pending of mine) {
    if (!isActive()) return;
    const key = keyOf(pending);
    if (
      pending.refused ||
      sending.has(key) ||
      Math.max(retryAt.get(key) ?? 0, pending.retryAfter ?? 0) > Date.now()
    )
      continue;
    sending.add(key);
    let remaining = pending;
    try {
      let completed = false;
      if (pending.voice) {
        const { audio, mimeType, questionNumber } = pending.voice;
        const take = {
          kind: "audio" as const,
          audio: new Uint8Array(Buffer.from(audio, "base64")),
          mimeType,
        };
        const result = await api.answer(pending, take, questionNumber).catch((error: unknown) => {
          // One refused take must not hold back the rest of the submission.
          if (!isPermanentRefusal(error)) throw error;
          record({
            type: "interview.answerRefused",
            question: questionNumber,
            status: httpStatus(error) ?? null,
          });
          return null;
        });
        completed = result?.completed ?? false;
        if (!completed) {
          const { voice: _acknowledged, ...unfinalized } = pending;
          remaining = unfinalized;
          await savePendingSubmission(remaining);
        }
      }
      if (!completed) {
        if (!isActive()) return;
        await api.autoSubmit(pending, pending.reason, pending.draft, pending.violation);
      }
      record({ type: "interview.pendingSent", sessionId: pending.sessionId });
      await clearPendingSubmission(userId, pending.sessionId);
      retryAt.delete(key);
      failures.delete(key);
      await onSent?.(pending);
    } catch (error) {
      const refused = isPermanentRefusal(error);
      const delay = retryAfterMs(error);
      if (refused) {
        await savePendingSubmission({ ...remaining, refused: true });
      } else if (delay > 0) {
        const retryAfter = Date.now() + delay;
        retryAt.set(key, retryAfter);
        await savePendingSubmission({ ...remaining, retryAfter });
      } else if (!isNoReply(error)) {
        retryAt.set(key, Date.now() + backOff(key));
      }
      record({ type: "interview.pendingFailed", status: httpStatus(error) ?? null, refused });
    } finally {
      sending.delete(key);
    }
  }
};
