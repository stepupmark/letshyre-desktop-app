import type { ResetError } from "@shared/auth/password-reset.schema";

export type ForgotStep = "email" | "code" | "password";

export const FORGOT_STEPS: ForgotStep[] = ["email", "code", "password"];

export const errorKey = (error: ResetError) => `forgot.errors.${error}` as const;
