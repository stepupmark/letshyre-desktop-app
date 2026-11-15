import { join } from "node:path";
import { app, BrowserWindow } from "electron";
import { logger } from "@main/platform/logger";
import { isTrustedUrl, rendererOrigin } from "@main/security/trusted-origin";

const isMac = process.platform === "darwin";

// Created already locked rather than locking a normal window, as v1 learned.
export const createInterviewWindow = (): BrowserWindow => {
  const window = new BrowserWindow({
    show: false,
    frame: false,
    kiosk: true,
    fullscreen: true,
    simpleFullscreen: isMac,
    alwaysOnTop: true,
    minimizable: false,
    maximizable: false,
    movable: false,
    resizable: false,
    skipTaskbar: true,
    backgroundColor: "#f7f8fa",
    webPreferences: {
      preload: join(__dirname, "../preload/app.cjs"),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      devTools: !app.isPackaged,
      backgroundThrottling: false,
    },
  });

  window.setAlwaysOnTop(true, "screen-saver");
  window.setContentProtection(true);
  if (isMac) window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event, url) => {
    if (!isTrustedUrl(url)) event.preventDefault();
  });
  window.webContents.on("render-process-gone", (_event, details) => {
    logger.error("interview renderer gone", details.reason);
    // The lockdown stays; main still holds the interview, so the page picks up where it was.
    if (!window.isDestroyed()) void window.loadURL(`${rendererOrigin()}/interview`);
  });
  window.once("ready-to-show", () => {
    window.show();
    window.focus();
  });

  void window.loadURL(`${rendererOrigin()}/interview`);
  return window;
};
