import { z } from "zod";

export const RESET_ERRORS = [
  "incorrect",
  "expired",
  "sessionLost",
  "tooManyCodes",
  "rateLimited",
  "sendFailed",
  "saveFailed",
  "network",
  "server",
] as const;

export type ResetError = (typeof RESET_ERRORS)[number];

export const resetResultSchema = z.discriminatedUnion("ok", [
  z.strictObject({ ok: z.literal(true) }),
  z.strictObject({ ok: z.literal(false), error: z.enum(RESET_ERRORS) }),
]);

export type ResetResult = z.infer<typeof resetResultSchema>;
