import { join } from "node:path";
import { app, BrowserWindow } from "electron";
import { rendererOrigin } from "@main/security/trusted-origin";

// Never shown. Its own renderer process with throttling off, so compositing and encoding
// never touch the interview's UI thread.
export const createRecorderWindow = (): BrowserWindow => {
  const window = new BrowserWindow({
    show: false,
    width: 320,
    height: 180,
    skipTaskbar: true,
    webPreferences: {
      preload: join(__dirname, "../preload/app.cjs"),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      devTools: !app.isPackaged,
      backgroundThrottling: false,
    },
  });
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event) => event.preventDefault());
  void window.loadURL(`${rendererOrigin()}/recorder`);
  return window;
};
