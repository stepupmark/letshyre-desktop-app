import { session } from "electron";
import { isTrustedUrl } from "./trusted-origin";

const ALLOWED_MEDIA = new Set(["audio", "video"]);

// Camera and microphone for our own pages; every other permission is refused.
export const restrictPermissions = (): void => {
  session.defaultSession.setPermissionRequestHandler((_contents, permission, callback, details) => {
    const isMedia =
      permission === "media" &&
      "mediaTypes" in details &&
      (details.mediaTypes ?? []).every((type) => ALLOWED_MEDIA.has(type));
    callback(isMedia && isTrustedUrl(details.requestingUrl));
  });
  session.defaultSession.setPermissionCheckHandler(
    (_contents, permission, requestingOrigin) =>
      permission === "media" && isTrustedUrl(requestingOrigin),
  );
};
