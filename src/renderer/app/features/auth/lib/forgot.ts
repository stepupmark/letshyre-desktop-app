import type { ResetError } from "@shared/auth/password-reset.schema";

export type ForgotStep = "email" | "code" | "password";

export const FORGOT_STEPS: ForgotStep[] = ["email", "code", "password"];

export const errorKey = (error: ResetError) => `forgot.errors.${error}` as const;

// A form field's text; a file field reads as empty.
export const textOf = (value: FormDataEntryValue | null): string =>
  typeof value === "string" ? value : "";
