import { IpcError } from "@shared/ipc/result";
import type { ResetError, ResetResult } from "@shared/account/account.schema";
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
// The page caches and prefetches cards, so any recent one may ask for a recording.
const CARDS_KEPT = 10;

type ResetSession = { email: string; key: string | null; verified: boolean; failures: number };

const failed = (error: unknown, fallback: ResetError): ResetResult => {
  const reason = resetErrorOf(error, fallback);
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
  // Recording URLs by card, for the candidate who opened them; the page asks by question number.
  let recordings = { owner: "", cards: new Map<string, (string | null)[]>() };

  const signedIn = () => {
    const user = auth.getUser();
    if (!user) throw new IpcError("UNAUTHENTICATED");
    return user;
  };

  const remember = (owner: string, id: string, audio: (string | null)[]) => {
    if (recordings.owner !== owner) recordings = { owner, cards: new Map() };
    const { cards } = recordings;
    cards.delete(id);
    cards.set(id, audio);
    const oldest = cards.keys().next().value;
    if (cards.size > CARDS_KEPT && oldest !== undefined) cards.delete(oldest);
  };

  const card = async (id: string) => {
    const owner = signedIn().id;
    const parsed = await orIpcError(api.scorecard(id));
    remember(owner, id, parsed.audio);
    return parsed;
  };

  return {
    "password.sendCode": async ({ email }) => {
      try {
        reset = { email, key: await api.sendResetCode(email), verified: false, failures: 0 };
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
        await api.verifyResetCode(current.email, current.key, code);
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
        await api.resetPassword(current.email, current.key, password);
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

    "account.profile": async () => orIpcError(api.profile(signedIn().name)),

    "scorecards.list": async () => {
      signedIn();
      return orIpcError(api.scorecards());
    },

    "scorecards.get": async ({ id }) => (await card(id)).report,

    "scorecards.audio": async ({ id, index }) => {
      const owner = signedIn().id;
      const known = recordings.owner === owner ? recordings.cards.get(id) : undefined;
      const url = (known ?? (await card(id)).audio)[index];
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
