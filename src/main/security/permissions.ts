import { app, session, type WebContents } from "electron";
import { roleOf } from "@main/windows/window-registry";
import { getSession } from "@main/session/session-store";
import { isTrustedUrl } from "./trusted-origin";

const ALLOWED_MEDIA = new Set(["audio", "video"]);
const SETUP_MEDIA_STEPS = new Set(["authenticated", "permissions", "identity"]);
const INTERVIEW_MEDIA_STEPS = new Set(["locked", "interviewing"]);

const canUseMedia = (contents: WebContents | null): boolean => {
  if (!contents) return false;
  const role = roleOf(contents);
  const { step } = getSession();
  if (role === "setup") return SETUP_MEDIA_STEPS.has(step);
  return (role === "interview" || role === "recorder") && INTERVIEW_MEDIA_STEPS.has(step);
};

const canCaptureDisplay = (contents: WebContents | null): boolean =>
  contents !== null && roleOf(contents) === "recorder" && canUseMedia(contents);

const stayHome = (event: Electron.Event, url: string) => {
  if (!isTrustedUrl(url)) event.preventDefault();
};

// Every web contents, shields and any future window included: no webviews, no new windows,
// no navigation or redirect off our own origin, in any frame.
export const guardAllContents = (): void => {
  app.on("web-contents-created", (_event, contents) => {
    contents.on("will-attach-webview", (event) => event.preventDefault());
    contents.setWindowOpenHandler(() => ({ action: "deny" }));
    contents.on("will-navigate", stayHome);
    contents.on("will-frame-navigate", (event) => stayHome(event, event.url));
    contents.on("will-redirect", stayHome);
  });
};

// Camera and microphone for our own pages, and screen capture for the recorder window only;
// every other permission is refused.
export const restrictPermissions = (): void => {
  session.defaultSession.setPermissionRequestHandler((contents, permission, callback, details) => {
    const isMedia =
      permission === "media" &&
      canUseMedia(contents) &&
      "mediaTypes" in details &&
      (details.mediaTypes?.length ?? 0) > 0 &&
      (details.mediaTypes ?? []).every((type) => ALLOWED_MEDIA.has(type));
    const isRecorder = permission === "display-capture" && canCaptureDisplay(contents);
    callback(details.isMainFrame && (isMedia || isRecorder) && isTrustedUrl(details.requestingUrl));
  });
  session.defaultSession.setPermissionCheckHandler(
    (contents, permission, requestingOrigin, details) =>
      details.isMainFrame &&
      ((permission === "media" && canUseMedia(contents)) ||
        (permission === "display-capture" && canCaptureDisplay(contents))) &&
      isTrustedUrl(requestingOrigin),
  );
  // A media player's download item would open a file browser inside the kiosk.
  session.defaultSession.on("will-download", (event) => event.preventDefault());
};
