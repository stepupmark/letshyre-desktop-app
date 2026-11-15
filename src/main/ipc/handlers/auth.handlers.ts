import type { AuthManager } from "@main/auth/auth-manager";
import type { IpcHandlers } from "@main/ipc/ipc-router";
import { getSession } from "@main/session/session-store";

export const createAuthHandlers = (
  auth: AuthManager,
): Pick<IpcHandlers, "session.get" | "auth.login" | "auth.logout"> => ({
  "session.get": async () => getSession(),
  "auth.login": (input) => auth.login(input),
  "auth.logout": () => auth.logout(),
});
