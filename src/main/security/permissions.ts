import { app, session } from "electron";
import { roleOf } from "@main/windows/window-registry";
import { isTrustedUrl } from "./trusted-origin";

const ALLOWED_MEDIA = new Set(["audio", "video"]);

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
      "mediaTypes" in details &&
      (details.mediaTypes ?? []).every((type) => ALLOWED_MEDIA.has(type));
    const isRecorder = permission === "display-capture" && roleOf(contents) === "recorder";
    callback((isMedia || isRecorder) && isTrustedUrl(details.requestingUrl));
  });
  session.defaultSession.setPermissionCheckHandler(
    (contents, permission, requestingOrigin) =>
      (permission === "media" ||
        (permission === "display-capture" &&
          contents !== null &&
          roleOf(contents) === "recorder")) &&
      isTrustedUrl(requestingOrigin),
  );
  // A media player's download item would open a file browser inside the kiosk.
  session.defaultSession.on("will-download", (event) => event.preventDefault());
};
