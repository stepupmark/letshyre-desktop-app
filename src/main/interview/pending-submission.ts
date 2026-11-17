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

// A submission the server has not taken yet, kept so the candidate can leave the lockdown
// and it is sent at the next launch or sign-in.
const vault = () => protectedFile(join(app.getPath("userData"), "pending-submission.enc"));

export const savePendingSubmission = async (entry: PendingSubmission): Promise<void> => {
  if (!(await vault().write(JSON.stringify(entry)))) {
    logger.warn("OS keystore unavailable; the pending submission is kept in memory only");
  }
};

export const clearPendingSubmission = (): Promise<void> => vault().remove();

const readPending = async (): Promise<PendingSubmission | null> => {
  const text = await vault().read();
  if (!text) return null;
  try {
    const parsed = pendingSchema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
};

// Only the account that took the interview sends it. A server that refuses it outright
// will refuse it every time, so it is dropped; anything else waits for the next try.
export const sendPendingSubmission = async (api: InterviewApi, userId: string): Promise<void> => {
  const pending = await readPending();
  if (!pending || pending.userId !== userId) return;
  try {
    await api.autoSubmit(pending, pending.reason, pending.draft);
    record({ type: "interview.pendingSent", sessionId: pending.sessionId });
    await clearPendingSubmission();
  } catch (error) {
    const status = isAxiosError(error) ? error.response?.status : undefined;
    const refused = status !== undefined && status >= 400 && status < 500 && status !== 401;
    record({ type: "interview.pendingFailed", status: status ?? null, dropped: refused });
    if (refused) await clearPendingSubmission();
  }
};
