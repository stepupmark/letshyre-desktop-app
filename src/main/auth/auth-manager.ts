import { join } from "node:path";
import { isAxiosError } from "axios";
import { app } from "electron";
import { z } from "zod";
import type { LoginInput, LoginResult } from "@shared/auth/auth.schema";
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
  let signOutPending = false;

  const persist = async (): Promise<void> => {
    if (!current) return vault.remove();
    if (!(await vault.write(JSON.stringify(current)))) {
      logger.warn("OS keystore unavailable; the session will not survive a restart");
    }
  };

  const start = async (user: AuthUser, tokens: Tokens): Promise<void> => {
    current = { ...tokens, user };
    await persist();
    dispatchSession({ type: "loggedIn", user });
  };

  const clear = async (): Promise<void> => {
    current = null;
    signOutPending = false;
    await persist();
    dispatchSession({ type: "loggedOut" });
  };

  onSessionChange(({ step }) => {
    if (signOutPending && !LIVE_STEPS.includes(step)) setImmediate(() => void clear());
  });

  return {
    getAccessToken: (): string | null => current?.accessToken ?? null,
    getUser: (): AuthUser | null => current?.user ?? null,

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
      const outcome = await api.login(input);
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
      await clear();
      record({ type: "auth.loggedOut" });
      if (refreshToken) {
        await api
          .logout(refreshToken)
          .catch((error: unknown) => logger.warn("logout call failed", error));
      }
    },

    // Resolves to the new access token or null when the session is over; throws when the
    // server could not be reached, so the caller sees a network error and retries.
    refresh: async (): Promise<string | null> => {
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
      if (tokens && current) {
        current = { ...current, ...tokens };
        await persist();
        return tokens.accessToken;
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
