import { join } from "node:path";
import { app, BrowserWindow, dialog, screen } from "electron";
import { isTrustedUrl, rendererOrigin } from "@main/security/trusted-origin";
import { logger } from "@main/platform/logger";
import { textZoom } from "@main/platform/text-size";
import { crashWhenHung } from "./hang-watch";
import { fitSetupWindow } from "./window-fit";

// Past this many crashes a minute, reloading would only loop; a fresh start is offered instead.
const CRASH_LIMIT = 3;
const CRASH_WINDOW_MS = 60_000;

const offerRestart = async (window: BrowserWindow): Promise<void> => {
  const { response } = await dialog.showMessageBox(window, {
    type: "error",
    buttons: ["Restart the app", "Close"],
    defaultId: 0,
    cancelId: 1,
    title: "The app stopped working",
    message: "The app stopped working",
    detail: "Restart it to carry on. Your sign-in and any saved interview are kept.",
  });
  if (response === 0) app.relaunch();
  app.quit();
};

export const createSetupWindow = (): BrowserWindow => {
  const { maximize, ...size } = fitSetupWindow(screen.getPrimaryDisplay().workAreaSize, textZoom());
  const window = new BrowserWindow({
    ...size,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: "#f4f6fa",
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
  let offered = false;
  window.webContents.on("render-process-gone", (_event, details) => {
    logger.error("setup renderer gone", details.reason);
    if (window.isDestroyed()) return;
    const now = Date.now();
    crashes = [...crashes.filter((at) => now - at < CRASH_WINDOW_MS), now];
    if (crashes.length <= CRASH_LIMIT) void window.loadURL(`${rendererOrigin()}/`);
    else if (!offered) {
      offered = true;
      void offerRestart(window);
    }
  });
  crashWhenHung(window, "setup");
  window.once("ready-to-show", () => {
    if (maximize) window.maximize();
    window.show();
  });

  void window.loadURL(`${rendererOrigin()}/`);
  return window;
};
