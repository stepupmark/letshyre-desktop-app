import { IpcError } from "@shared/ipc/result";
import type { ResetResult } from "@shared/account/account.schema";
import { resetErrorOf, type AccountApi } from "@main/api/account.api";
import { toIpcError } from "@main/api/api-error";
import type { AuthManager } from "@main/auth/auth-manager";
import type { IpcHandlers } from "@main/ipc/ipc-router";
import { record } from "@main/journal/event-journal";
import { logger } from "@main/platform/logger";

type AccountChannel =
  | "password.sendCode"
  | "password.verifyCode"
  | "password.reset"
  | "account.profile"
  | "scorecards.list"
  | "scorecards.get"
  | "scorecards.audio";

// Wrong codes before the page must ask for a new one.
const MAX_TRIES = 5;

type ResetSession = { email: string; key: string | null; verified: boolean; failures: number };

const failed = (error: unknown): ResetResult => {
  const reason = resetErrorOf(error);
  if (reason === "server" || reason === "network") logger.warn("password reset call failed", error);
  return { ok: false, error: reason === "noAccount" ? "incorrect" : reason };
};

const orIpcError = async <T>(work: Promise<T>): Promise<T> => {
  try {
    return await work;
  } catch (error) {
    throw toIpcError(error);
  }
};

export const createAccountHandlers = (
  api: AccountApi,
  auth: AuthManager,
): Pick<IpcHandlers, AccountChannel> => {
  // The code's session key never leaves main. An unknown email gets a session with no key,
  // so the reset page cannot be used to check who has an account.
  let reset: ResetSession | null = null;
  // Recording URLs for the score card last opened; the page asks by question number only.
  let recordings: { id: string; audio: (string | null)[] } | null = null;

  const signedIn = () => {
    const user = auth.getUser();
    if (!user) throw new IpcError("UNAUTHENTICATED");
    return user;
  };

  return {
    "password.sendCode": async ({ email }) => {
      try {
        reset = { email, key: await api.sendResetCode(email), verified: false, failures: 0 };
      } catch (error) {
        if (resetErrorOf(error) !== "noAccount") return failed(error);
        reset = { email, key: null, verified: false, failures: 0 };
      }
      record({ type: "password.codeSent" });
      return { ok: true };
    },

    "password.verifyCode": async ({ code }) => {
      const current = reset;
      if (!current) return { ok: false, error: "sessionLost" };
      if (current.failures >= MAX_TRIES) return { ok: false, error: "tooMany" };
      try {
        if (!current.key) throw new Error("no account");
        await api.verifyResetCode(current.email, current.key, code);
        current.verified = true;
        return { ok: true };
      } catch (error) {
        const result = current.key ? failed(error) : ({ ok: false, error: "incorrect" } as const);
        if (!result.ok && result.error === "incorrect") current.failures += 1;
        return result;
      }
    },

    "password.reset": async ({ password }) => {
      const current = reset;
      if (!current?.key || !current.verified) return { ok: false, error: "sessionLost" };
      try {
        await api.resetPassword(current.email, current.key, password);
        reset = null;
        record({ type: "password.reset" });
        return { ok: true };
      } catch (error) {
        return failed(error);
      }
    },

    "account.profile": async () => orIpcError(api.profile(signedIn().name)),

    "scorecards.list": async () => {
      signedIn();
      return orIpcError(api.scorecards());
    },

    "scorecards.get": async ({ id }) => {
      signedIn();
      const { report, audio } = await orIpcError(api.scorecard(id));
      recordings = { id, audio };
      return report;
    },

    "scorecards.audio": async ({ id, index }) => {
      signedIn();
      const url = recordings?.id === id ? recordings.audio[index] : null;
      if (!url) throw new IpcError("BAD_INPUT");
      const audio = await api.audio(url).catch((error: unknown) => {
        logger.warn("spoken answer failed to load", error);
        return null;
      });
      if (!audio) throw new IpcError("SERVER");
      return audio;
    },
  };
};
