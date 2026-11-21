import { join } from "node:path";
import { isAxiosError } from "axios";
import { app } from "electron";
import { z } from "zod";
import { TERMINATION_REASONS } from "@shared/interview/termination";
import type { InterviewApi } from "@main/api/interview.api";
import { record } from "@main/journal/event-journal";
import { logger } from "@main/platform/logger";
import { protectedFile } from "@main/platform/protected-file";

const pendingSchema = z.strictObject({
  userId: z.string(),
  interviewId: z.string(),
  sessionId: z.string(),
  reason: z.enum(TERMINATION_REASONS),
  draft: z.string(),
});

export type PendingSubmission = z.infer<typeof pendingSchema>;

// Submissions the server has not taken yet, one per interview, kept so the candidate can
// leave the lockdown and each is sent at the next sign-in.
const vault = () => protectedFile(join(app.getPath("userData"), "pending-submission.enc"));

// The first build kept a single entry rather than a list.
const storedSchema = z.union([z.array(pendingSchema), pendingSchema.transform((entry) => [entry])]);

const readAll = async (): Promise<PendingSubmission[]> => {
  const text = await vault().read();
  if (!text) return [];
  try {
    const parsed = storedSchema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
};

const writeAll = async (entries: PendingSubmission[]): Promise<void> => {
  if (entries.length === 0) return vault().remove();
  if (!(await vault().write(JSON.stringify(entries)))) {
    logger.warn("OS keystore unavailable; the pending submission is kept in memory only");
  }
};

// Every read-modify-write runs in turn, so two updates never drop each other's entry.
let queue: Promise<unknown> = Promise.resolve();
const update = (change: (entries: PendingSubmission[]) => PendingSubmission[]): Promise<void> => {
  const next = queue.then(async () => writeAll(change(await readAll())));
  queue = next.catch(() => undefined);
  return next;
};

const without = (entries: PendingSubmission[], sessionId: string) =>
  entries.filter((entry) => entry.sessionId !== sessionId);

export const savePendingSubmission = (entry: PendingSubmission): Promise<void> =>
  update((entries) => [...without(entries, entry.sessionId), entry]);

export const clearPendingSubmission = (sessionId: string): Promise<void> =>
  update((entries) => without(entries, sessionId));

// Only the account that took an interview sends it. A server that refuses one outright will
// refuse it every time, so it is dropped; anything else waits for the next try.
export const sendPendingSubmission = async (api: InterviewApi, userId: string): Promise<void> => {
  const mine = (await readAll()).filter((entry) => entry.userId === userId);
  for (const pending of mine) {
    try {
      await api.autoSubmit(pending, pending.reason, pending.draft);
      record({ type: "interview.pendingSent", sessionId: pending.sessionId });
      await clearPendingSubmission(pending.sessionId);
    } catch (error) {
      const status = isAxiosError(error) ? error.response?.status : undefined;
      const refused = status !== undefined && status >= 400 && status < 500 && status !== 401;
      record({ type: "interview.pendingFailed", status: status ?? null, dropped: refused });
      if (refused) await clearPendingSubmission(pending.sessionId);
    }
  }
};
