import { join } from "node:path";
import { app } from "electron";
import { z } from "zod";
import type { LoginInput, LoginResult } from "@shared/auth/auth.schema";
import { authUserSchema, type AuthUser } from "@shared/session/session-machine";
import type { AuthApi, Tokens } from "@main/api/auth.api";
import { record } from "@main/journal/event-journal";
import { logger } from "@main/platform/logger";
import { protectedFile } from "@main/platform/protected-file";
import { dispatchSession } from "@main/session/session-store";

const storedSessionSchema = z.strictObject({
  accessToken: z.string().min(1),
  refreshToken: z.string().nullable(),
  user: authUserSchema,
});

type StoredSession = z.infer<typeof storedSessionSchema>;

export const createAuthManager = (api: AuthApi) => {
  const vault = protectedFile(join(app.getPath("userData"), "session.enc"));
  let current: StoredSession | null = null;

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
    await persist();
    dispatchSession({ type: "loggedOut" });
  };

  return {
    getAccessToken: (): string | null => current?.accessToken ?? null,
    getUser: (): AuthUser | null => current?.user ?? null,

    restore: async (): Promise<void> => {
      const text = await vault.read();
      if (!text) return;
      const parsed = storedSessionSchema.safeParse(JSON.parse(text));
      if (!parsed.success) {
        await vault.remove();
        return;
      }
      await start(parsed.data.user, parsed.data);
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

    refresh: async (): Promise<string | null> => {
      const refreshToken = current?.refreshToken;
      const tokens = refreshToken ? await api.refresh(refreshToken).catch(() => null) : null;
      if (!tokens || !current) {
        record({ type: "auth.refreshFailed" });
        await clear();
        return null;
      }
      current = { ...current, ...tokens };
      await persist();
      return tokens.accessToken;
    },
  };
};

export type AuthManager = ReturnType<typeof createAuthManager>;
