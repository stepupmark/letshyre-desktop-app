import { join } from "node:path";
import { app, BrowserWindow } from "electron";
import { appHandlers } from "./ipc/handlers/app.handlers";
import { registerIpcRouter } from "./ipc/ipc-router";
import { logger } from "./platform/logger";
import { startUtility } from "./platform/utility-host";
import { registerAppScheme, serveApp } from "./security/app-protocol";
import { createSetupWindow } from "./windows/setup-window";

const usesDevServer = !app.isPackaged && Boolean(process.env["ELECTRON_RENDERER_URL"]);

const start = async (): Promise<void> => {
  try {
    await app.whenReady();
    if (!usesDevServer) await serveApp(join(__dirname, "../renderer/client"));
    registerIpcRouter({ ...appHandlers });
    startUtility("sentinel");
    startUtility("uploader");
    createSetupWindow();
  } catch (error) {
    logger.error("startup failed", error);
    app.exit(1);
  }
};

registerAppScheme();

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    const [window] = BrowserWindow.getAllWindows();
    if (window?.isMinimized()) window.restore();
    window?.focus();
  });
  app.on("window-all-closed", () => app.quit());
  void start();
}
