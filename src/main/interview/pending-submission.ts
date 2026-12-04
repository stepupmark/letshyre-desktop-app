import { join } from "node:path";
import { app } from "electron";
import { z } from "zod";
import { TERMINATION_REASONS } from "@shared/interview/termination";
import type { InterviewApi } from "@main/api/interview.api";
import { httpStatus, isPermanentRefusal, retryAfterMs } from "@main/api/api-error";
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
const vault = () => protectedFile(join(app.getPath("userData"), "pending-submission.enc"));

// The first build kept a single entry rather than a list.
const storedSchema = z.union([z.array(pendingSchema), pendingSchema.transform((entry) => [entry])]);

const volatile = new Map<string, PendingSubmission | null>();
export const hasUnsavedSubmission = (userId: string): boolean =>
  [...volatile.values()].some((entry) => entry?.userId === userId);

const keyOf = ({ userId, sessionId }: PendingSubmission): string =>
  JSON.stringify([userId, sessionId]);

const readDisk = async (): Promise<PendingSubmission[]> => {
  const text = await vault().read(true);
  if (!text) return [];
  return storedSchema.parse(JSON.parse(text));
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
const update = (key: string, entry: PendingSubmission | null): Promise<boolean> => {
  const next = queue.then(async () => {
    volatile.set(key, entry);
    try {
      const entries = overlay(await readDisk());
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
  update(keyOf(entry), entry);

export const clearPendingSubmission = (userId: string, sessionId: string): Promise<boolean> =>
  update(JSON.stringify([userId, sessionId]), null);

const sending = new Set<string>();
const retryAt = new Map<string, number>();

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
  const mine = overlay(disk).filter((entry) => entry.userId === userId);
  for (const pending of mine) {
    if (!isActive()) return;
    const key = keyOf(pending);
    if (sending.has(key) || Math.max(retryAt.get(key) ?? 0, pending.retryAfter ?? 0) > Date.now())
      continue;
    sending.add(key);
    let remaining = pending;
    try {
      let completed = false;
      if (pending.voice) {
        const { audio, mimeType, questionNumber } = pending.voice;
        const result = await api.answer(
          pending,
          { kind: "audio", audio: new Uint8Array(Buffer.from(audio, "base64")), mimeType },
          questionNumber,
        );
        completed = result.completed;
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
      await onSent?.(pending);
    } catch (error) {
      const refused = isPermanentRefusal(error);
      const delay = retryAfterMs(error);
      if (refused) retryAt.set(key, Number.POSITIVE_INFINITY);
      else if (delay > 0) {
        const retryAfter = Date.now() + delay;
        retryAt.set(key, retryAfter);
        await savePendingSubmission({ ...remaining, retryAfter });
      }
      record({ type: "interview.pendingFailed", status: httpStatus(error) ?? null, refused });
    } finally {
      sending.delete(key);
    }
  }
};
