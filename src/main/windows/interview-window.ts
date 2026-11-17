import { join } from "node:path";
import { app, BrowserWindow } from "electron";
import { record } from "@main/journal/event-journal";
import { logger } from "@main/platform/logger";
import { isTrustedUrl, rendererOrigin } from "@main/security/trusted-origin";

const isMac = process.platform === "darwin";
// More crashes than this within the window and the interview is submitted instead.
const CRASH_LIMIT = 3;
const CRASH_WINDOW_MS = 60_000;
const SLOW_RELOAD_MS = 5000;

// Reload and zoom would lose a voice take or break the layout; the default menu that
// carried them is gone, and this catches what Chromium handles itself.
const isBlockedKey = (input: Electron.Input): boolean => {
  const mod = input.control || input.meta;
  const key = input.key.toLowerCase();
  if (input.key === "F5" || input.key === "F11") return true;
  return mod && (key === "r" || key === "+" || key === "-" || key === "=" || key === "0");
};

// Created already locked rather than locking a normal window, as v1 learned.
export const createInterviewWindow = (onCrashLimit: () => void): BrowserWindow => {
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
  window.webContents.on("before-input-event", (event, input) => {
    if (input.type === "keyDown" && isBlockedKey(input)) event.preventDefault();
  });
  void window.webContents.setVisualZoomLevelLimits(1, 1);

  // The lockdown stays; main still holds the interview, so the page picks up where it was.
  const reload = () => {
    if (!window.isDestroyed()) void window.loadURL(`${rendererOrigin()}/interview`);
  };
  let crashes: number[] = [];
  window.webContents.on("render-process-gone", (_event, details) => {
    logger.error("interview renderer gone", details.reason);
    const now = Date.now();
    crashes = [...crashes.filter((at) => now - at < CRASH_WINDOW_MS), now];
    record({ type: "interview.rendererGone", reason: details.reason, recent: crashes.length });
    if (crashes.length >= CRASH_LIMIT) onCrashLimit();
    if (crashes.length > CRASH_LIMIT) setTimeout(reload, SLOW_RELOAD_MS);
    else reload();
  });
  window.once("ready-to-show", () => {
    window.show();
    window.focus();
  });

  void window.loadURL(`${rendererOrigin()}/interview`);
  return window;
};
