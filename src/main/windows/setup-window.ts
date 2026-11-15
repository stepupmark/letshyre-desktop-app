import { join } from "node:path";
import { app, BrowserWindow } from "electron";
import { isTrustedUrl, rendererOrigin } from "@main/security/trusted-origin";
import { logger } from "@main/platform/logger";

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
  window.webContents.on("render-process-gone", (_event, details) => {
    logger.error("setup renderer gone", details.reason);
  });
  window.once("ready-to-show", () => window.show());

  void window.loadURL(`${rendererOrigin()}/`);
  return window;
};
