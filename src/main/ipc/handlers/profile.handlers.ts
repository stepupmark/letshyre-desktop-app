import { IpcError } from "@shared/ipc/result";
import { toIpcError } from "@main/api/api-error";
import type { ProfileApi } from "@main/api/profile.api";
import type { AuthManager } from "@main/auth/auth-manager";
import type { IpcHandlers } from "@main/ipc/ipc-router";
import { logger } from "@main/platform/logger";
import { openExternal } from "@main/security/external-links";
import { updateEvidence } from "@main/setup/setup-evidence";

export const createProfileHandlers = (
  api: ProfileApi,
  auth: AuthManager,
): Pick<IpcHandlers, "profile.get" | "profile.photo" | "profile.openWeb"> => {
  // Only a URL the backend gave us is ever fetched; the renderer cannot pass one.
  let photo: { sessionId: number; url: string | null } | null = null;

  return {
    "profile.get": async () => {
      const user = auth.getUser();
      if (!user) throw new IpcError("UNAUTHENTICATED");
      const sessionId = auth.getSessionId();
      try {
        const profile = await api.get(user.name);
        if (sessionId !== auth.getSessionId()) throw new IpcError("WRONG_STATE");
        photo = { sessionId, url: profile.photoUrl };
        updateEvidence({
          attemptsRemaining: profile.attempts?.remaining ?? null,
          profileComplete: profile.profileComplete,
        });
        return profile;
      } catch (error) {
        throw toIpcError(error);
      }
    },

    "profile.photo": async () => {
      const sessionId = auth.getSessionId();
      if (!photo?.url || photo.sessionId !== sessionId) return null;
      const result = await api.photo(photo.url).catch((error: unknown) => {
        logger.warn("profile photo failed", error);
        return null;
      });
      return sessionId === auth.getSessionId() ? result : null;
    },

    "profile.openWeb": () => openExternal("profileWeb"),
  };
};
