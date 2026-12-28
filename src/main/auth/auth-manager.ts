import { join } from "node:path";
import { isAxiosError } from "axios";
import { app } from "electron";
import { z } from "zod";
import type { LoginInput, LoginResult, SignInAgainResult } from "@shared/auth/auth.schema";
import { IpcError } from "@shared/ipc/result";
import { authUserSchema, type AuthUser, type SessionStep } from "@shared/session/session-machine";
import type { AuthApi, Tokens } from "@main/api/auth.api";
import { record } from "@main/journal/event-journal";
import { logger } from "@main/platform/logger";
import { protectedFile } from "@main/platform/protected-file";
import { dispatchSession, getSession, onSessionChange } from "@main/session/session-store";

const storedSessionSchema = z.strictObject({
  accessToken: z.string().min(1),
  refreshToken: z.string().nullable(),
  user: authUserSchema,
});

type StoredSession = z.infer<typeof storedSessionSchema>;

const LIVE_STEPS: readonly SessionStep[] = ["locked", "interviewing", "submitting"];

export type RefreshFailure = "retry" | "signOut" | "signOutAfterInterview";

// Only a server that answered "no" ends the session, and never in the middle of an interview.
export const refreshFailureAction = (error: unknown, step: SessionStep): RefreshFailure => {
  const status = isAxiosError(error) ? error.response?.status : undefined;
  const rejected = error === null || status === 400 || status === 401 || status === 403;
  if (!rejected) return "retry";
  return LIVE_STEPS.includes(step) ? "signOutAfterInterview" : "signOut";
};

const parseStored = (text: string): StoredSession | null => {
  try {
    const parsed = storedSessionSchema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
};

export const createAuthManager = (api: AuthApi) => {
  const vault = protectedFile(join(app.getPath("userData"), "session.enc"));
  let current: StoredSession | null = null;
  let sessionId = 0;
  let signOutPending = false;
  let writes = Promise.resolve();

  const persist = (): Promise<void> => {
    const snapshot = current;
    const next = writes.then(async () => {
      if (!snapshot) await vault.purge();
      else if (!(await vault.write(JSON.stringify(snapshot)))) {
        logger.warn("OS keystore unavailable; the session will not survive a restart");
      }
      return undefined;
    });
    writes = next.catch(() => undefined);
    return next;
  };

  const start = async (user: AuthUser, tokens: Tokens): Promise<void> => {
    const id = ++sessionId;
    signOutPending = false;
    current = { ...tokens, user };
    await persist().catch((error: unknown) => logger.warn("Sign-in could not be saved", error));
    if (id === sessionId) dispatchSession({ type: "loggedIn", user });
  };

  const clear = async (): Promise<void> => {
    const id = ++sessionId;
    current = null;
    signOutPending = false;
    try {
      await persist();
    } finally {
      if (id === sessionId) dispatchSession({ type: "loggedOut" });
    }
  };

  onSessionChange(({ step }) => {
    if (!signOutPending || LIVE_STEPS.includes(step)) return;
    const id = sessionId;
    setImmediate(() => {
      if (id === sessionId && signOutPending)
        void clear().catch((error: unknown) =>
          logger.warn("Saved sign-in could not be removed", error),
        );
    });
  });

  return {
    getAccessToken: (): string | null => current?.accessToken ?? null,
    getUser: (): AuthUser | null => current?.user ?? null,
    getSessionId: (): number => sessionId,
    // The server ended the sign-in during the interview.
    needsSignIn: (): boolean => signOutPending,

    // Signs the same candidate in again without leaving the interview.
    signInAgain: async (password: string): Promise<SignInAgainResult> => {
      const user = current?.user;
      if (!user || !signOutPending) throw new IpcError("WRONG_STATE");
      const id = sessionId;
      const outcome = await api.login({ email: user.email, password });
      if (id !== sessionId) throw new IpcError("WRONG_STATE");
      const sameUser = outcome.ok && outcome.user.id === user.id;
      record({
        type: sameUser ? "auth.signedInAgain" : "auth.signInAgainFailed",
        ...(outcome.ok ? {} : { code: outcome.code }),
      });
      if (!outcome.ok) return outcome;
      if (!sameUser) return { ok: false, code: "invalidCredentials" };
      current = { ...outcome.tokens, user };
      signOutPending = false;
      await persist().catch((error: unknown) => logger.warn("Sign-in could not be saved", error));
      return { ok: true };
    },

    restore: async (): Promise<void> => {
      const text = await vault.read();
      if (!text) return;
      const stored = parseStored(text);
      if (!stored) {
        await vault.remove();
        return;
      }
      await start(stored.user, stored);
      record({ type: "auth.restored" });
    },

    login: async (input: LoginInput): Promise<LoginResult> => {
      const id = sessionId;
      const outcome = await api.login(input);
      if (id !== sessionId || current) throw new IpcError("WRONG_STATE");
      record({
        type: outcome.ok ? "auth.loggedIn" : "auth.loginFailed",
        ...(outcome.ok ? {} : { code: outcome.code }),
      });
      if (!outcome.ok) return outcome;
      await start(outcome.user, outcome.tokens);
      return { ok: true, user: outcome.user };
    },

    logout: async (): Promise<void> => {
      const refreshToken = current?.refreshToken;
      try {
        await clear();
      } finally {
        record({ type: "auth.loggedOut" });
        // Also ends a saved sign-in that could not be deleted.
        if (refreshToken) {
          await api
            .logout(refreshToken)
            .catch((error: unknown) => logger.warn("logout call failed", error));
        }
      }
    },

    // Resolves to the new access token or null when the session is over; throws when the
    // server could not be reached, so the caller sees a network error and retries.
    refresh: async (): Promise<string | null> => {
      const id = sessionId;
      const refreshToken = current?.refreshToken;
      let tokens: Tokens | null = null;
      let failure: unknown = null;
      if (refreshToken) {
        try {
          tokens = await api.refresh(refreshToken);
        } catch (error) {
          failure = error;
        }
      }
      if (id !== sessionId) return null;
      // Signed in again while this was on its way: its answer is about the old token.
      if (current?.refreshToken !== refreshToken) return current?.accessToken ?? null;
      if (tokens && current) {
        current = { ...current, ...tokens };
        await persist().catch((error: unknown) =>
          logger.warn("Refreshed sign-in could not be saved", error),
        );
        return id === sessionId ? tokens.accessToken : null;
      }

      const action = refreshFailureAction(failure, getSession().step);
      record({ type: "auth.refreshFailed", action });
      if (action === "retry") throw failure;
      if (action === "signOut") await clear();
      else signOutPending = true;
      return null;
    },
  };
};

export type AuthManager = ReturnType<typeof createAuthManager>;
