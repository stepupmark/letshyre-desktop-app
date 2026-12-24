import type { AuthErrorCode } from "@shared/auth/auth.schema";

export const LOGIN_ERROR_KEYS = {
  invalidCredentials: "login.errors.invalidCredentials",
  accountInactive: "login.errors.accountInactive",
  refused: "login.errors.refused",
  wrongRole: "login.errors.wrongRole",
  rateLimited: "login.errors.rateLimited",
  serverError: "login.errors.serverError",
  network: "login.errors.network",
  timeout: "login.errors.timeout",
  malformedResponse: "login.errors.generic",
} as const satisfies Record<AuthErrorCode, string>;

export const FIELD_ERROR_KEYS = {
  emailRequired: "login.errors.emailRequired",
  emailTooLong: "login.errors.emailTooLong",
  invalidEmail: "login.errors.invalidEmail",
  passwordRequired: "login.errors.passwordRequired",
} as const;

export type FieldErrorCode = keyof typeof FIELD_ERROR_KEYS;

export const isFieldErrorCode = (value: unknown): value is FieldErrorCode =>
  typeof value === "string" && value in FIELD_ERROR_KEYS;
