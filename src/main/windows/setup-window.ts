import { join } from "node:path";
import { app, BrowserWindow } from "electron";
import { isTrustedUrl, rendererOrigin } from "@main/security/trusted-origin";
import { logger } from "@main/platform/logger";
import { crashWhenHung } from "./hang-watch";

// Past this many crashes a minute, reloading would only loop; the window stays as it is.
const CRASH_LIMIT = 3;
const CRASH_WINDOW_MS = 60_000;

export const createSetupWindow = (): BrowserWindow => {
  const window = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 960,
    minHeight: 640,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, "../preload/app.cjs"),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      devTools: !app.isPackaged,
    },
  });

  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event, url) => {
    if (!isTrustedUrl(url)) event.preventDefault();
  });
  let crashes: number[] = [];
  window.webContents.on("render-process-gone", (_event, details) => {
    logger.error("setup renderer gone", details.reason);
    const now = Date.now();
    crashes = [...crashes.filter((at) => now - at < CRASH_WINDOW_MS), now];
    if (crashes.length <= CRASH_LIMIT && !window.isDestroyed()) {
      void window.loadURL(`${rendererOrigin()}/`);
    }
  });
  crashWhenHung(window, "setup");
  window.once("ready-to-show", () => window.show());

  void window.loadURL(`${rendererOrigin()}/`);
  return window;
};
