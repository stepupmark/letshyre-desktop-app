import { z } from "zod";
import { authUserSchema } from "@shared/session/session-machine";

export const EMAIL_MAX_LENGTH = 254;

export const loginInputSchema = z.strictObject({
  email: z
    .string()
    .trim()
    .min(1, "emailRequired")
    .max(EMAIL_MAX_LENGTH, "emailTooLong")
    .pipe(z.email("invalidEmail")),
  password: z.string().min(1, "passwordRequired"),
});

export type LoginInput = z.infer<typeof loginInputSchema>;

export const AUTH_ERROR_CODES = [
  "invalidCredentials",
  "accountInactive",
  "wrongRole",
  "rateLimited",
  "serverError",
  "network",
  "timeout",
  "malformedResponse",
] as const;

export type AuthErrorCode = (typeof AUTH_ERROR_CODES)[number];

export const loginResultSchema = z.discriminatedUnion("ok", [
  z.strictObject({ ok: z.literal(true), user: authUserSchema }),
  z.strictObject({
    ok: z.literal(false),
    code: z.enum(AUTH_ERROR_CODES),
    retryAfterSeconds: z.number().optional(),
  }),
]);

export type LoginResult = z.infer<typeof loginResultSchema>;
