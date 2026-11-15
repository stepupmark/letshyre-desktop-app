import { IpcError } from "@shared/ipc/result";
import { toIpcError } from "@main/api/api-error";
import type { ProfileApi } from "@main/api/profile.api";
import type { AuthManager } from "@main/auth/auth-manager";
import type { IpcHandlers } from "@main/ipc/ipc-router";
import { logger } from "@main/platform/logger";
import { updateEvidence } from "@main/setup/setup-evidence";

export const createProfileHandlers = (
  api: ProfileApi,
  auth: AuthManager,
): Pick<IpcHandlers, "profile.get" | "profile.photo"> => {
  // Only a URL the backend gave us is ever fetched; the renderer cannot pass one.
  let photoUrl: string | null = null;

  return {
    "profile.get": async () => {
      const user = auth.getUser();
      if (!user) throw new IpcError("UNAUTHENTICATED");
      try {
        const profile = await api.get(user.name);
        photoUrl = profile.photoUrl;
        updateEvidence({ attemptsRemaining: profile.attempts?.remaining ?? null });
        return profile;
      } catch (error) {
        throw toIpcError(error);
      }
    },

    "profile.photo": async () => {
      if (!photoUrl) return null;
      return api.photo(photoUrl).catch((error: unknown) => {
        logger.warn("profile photo failed", error);
        return null;
      });
    },
  };
};
