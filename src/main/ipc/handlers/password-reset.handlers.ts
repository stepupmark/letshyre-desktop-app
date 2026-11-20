import type { ResetError, ResetResult } from "@shared/auth/password-reset.schema";
import { resetErrorOf, type PasswordResetApi } from "@main/api/password-reset.api";
import type { IpcHandlers } from "@main/ipc/ipc-router";
import { record } from "@main/journal/event-journal";
import { logger } from "@main/platform/logger";
import { onSessionChange } from "@main/session/session-store";

type ResetChannel = "password.sendCode" | "password.verifyCode" | "password.reset";

// Wrong codes before the page must ask for a new one.
const MAX_TRIES = 5;

type ResetSession = { email: string; key: string | null; verified: boolean; failures: number };

const failed = (error: unknown, fallback: ResetError): ResetResult => {
  const reason = resetErrorOf(error, fallback);
  if (reason === "server" || reason === "network") logger.warn("password reset call failed", error);
  return { ok: false, error: reason === "noAccount" ? "incorrect" : reason };
};

export const createPasswordResetHandlers = (
  api: PasswordResetApi,
): Pick<IpcHandlers, ResetChannel> => {
  // The code's session key never leaves main. An unknown email gets a session with no key,
  // so the reset page cannot be used to check who has an account.
  let reset: ResetSession | null = null;
  // Signing in ends any reset in progress, so its key doesn't linger in memory.
  onSessionChange(({ step }) => {
    if (step !== "idle") reset = null;
  });

  return {
    "password.sendCode": async ({ email }) => {
      try {
        reset = { email, key: await api.sendCode(email), verified: false, failures: 0 };
      } catch (error) {
        if (resetErrorOf(error, "sendFailed") !== "noAccount") return failed(error, "sendFailed");
        reset = { email, key: null, verified: false, failures: 0 };
      }
      record({ type: "password.codeSent" });
      return { ok: true };
    },

    "password.verifyCode": async ({ code }) => {
      const current = reset;
      if (!current) return { ok: false, error: "sessionLost" };
      if (current.failures >= MAX_TRIES) return { ok: false, error: "tooManyCodes" };
      try {
        if (!current.key) throw new Error("no account");
        await api.verifyCode(current.email, current.key, code);
        current.verified = true;
        return { ok: true };
      } catch (error) {
        const result = current.key
          ? failed(error, "incorrect")
          : ({ ok: false, error: "incorrect" } as const);
        if (!result.ok && result.error === "incorrect") current.failures += 1;
        return result;
      }
    },

    "password.reset": async ({ password }) => {
      const current = reset;
      if (!current?.key || !current.verified) return { ok: false, error: "sessionLost" };
      try {
        await api.reset(current.email, current.key, password);
        reset = null;
        record({ type: "password.reset" });
        return { ok: true };
      } catch (error) {
        const result = failed(error, "saveFailed");
        // A code problem at this step means the verification is gone; the page starts over.
        return !result.ok && (result.error === "incorrect" || result.error === "expired")
          ? { ok: false, error: "sessionLost" }
          : result;
      }
    },
  };
};
