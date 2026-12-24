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
  "refused",
  "wrongRole",
  "rateLimited",
  "serverError",
  "network",
  "timeout",
  "malformedResponse",
] as const;

export type AuthErrorCode = (typeof AUTH_ERROR_CODES)[number];

const loginFailureSchema = z.strictObject({
  ok: z.literal(false),
  code: z.enum(AUTH_ERROR_CODES),
  retryAfterSeconds: z.number().optional(),
});

export const loginResultSchema = z.discriminatedUnion("ok", [
  z.strictObject({ ok: z.literal(true), user: authUserSchema }),
  loginFailureSchema,
]);

export type LoginResult = z.infer<typeof loginResultSchema>;

// The password only: the account is the one already taking the interview.
export const signInAgainInputSchema = z.strictObject({ password: z.string().min(1).max(1024) });

export const signInAgainResultSchema = z.discriminatedUnion("ok", [
  z.strictObject({ ok: z.literal(true) }),
  loginFailureSchema,
]);

export type SignInAgainResult = z.infer<typeof signInAgainResultSchema>;
