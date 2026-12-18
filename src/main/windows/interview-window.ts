import { join } from "node:path";
import { app, BrowserWindow, screen } from "electron";
import { record } from "@main/journal/event-journal";
import { logger } from "@main/platform/logger";
import { crashWhenHung } from "./hang-watch";
import { isTrustedUrl, rendererOrigin } from "@main/security/trusted-origin";
import { windowsWithRole } from "@main/windows/window-registry";

const isMac = process.platform === "darwin";
const isWin = process.platform === "win32";
// More crashes than this within the window and the interview is submitted instead.
const CRASH_LIMIT = 3;
const CRASH_WINDOW_MS = 60_000;
const SLOW_RELOAD_MS = 5000;
// Kiosk resizes the window a few times after the show; it is revealed once that settles.
const REVEAL_MS = 150;
// Lets screenshots be taken while working on the interview screens; ignored when packaged.
const allowCapture = (): boolean => !app.isPackaged && process.env["PROCTOR_ALLOW_CAPTURE"] === "1";

// Reload and zoom would lose a voice take or break the layout; the default menu that
// carried them is gone, and this catches what Chromium handles itself.
const isBlockedKey = (input: Electron.Input): boolean => {
  const mod = input.control || input.meta;
  const key = input.key.toLowerCase();
  if (input.key === "F5" || input.key === "F11") return true;
  return mod && (key === "r" || key === "+" || key === "-" || key === "=" || key === "0");
};

// The display the candidate did setup on; the primary when there is none.
const homeBounds = (): Electron.Rectangle => {
  const [setup] = windowsWithRole("setup");
  return (setup ? screen.getDisplayMatching(setup.getBounds()) : screen.getPrimaryDisplay()).bounds;
};

// Created already locked rather than locking a normal window, as v1 learned. On Windows,
// kiosk on a hidden window sizes it before it knows its monitor's scaling (80% of the
// screen at 125%), so it is created covering the display and kiosk follows the show. It
// opens invisible so neither the Windows open animation nor those resizes are seen.
export const createInterviewWindow = (
  onCrashLimit: () => void,
  onRevealed: () => void,
  practice: boolean,
): BrowserWindow => {
  const locked = !practice && (app.isPackaged || import.meta.env.MODE !== "e2e");
  const window = new BrowserWindow({
    ...homeBounds(),
    show: false,
    opacity: isWin ? 0 : 1,
    frame: false,
    kiosk: locked && !isWin,
    fullscreen: locked && !isWin,
    simpleFullscreen: locked && isMac,
    alwaysOnTop: locked,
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

  if (locked) {
    window.setAlwaysOnTop(true, "screen-saver");
    window.setContentProtection(!allowCapture());
    if (isMac) window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  }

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
  crashWhenHung(window, "interview");
  window.once("ready-to-show", () => {
    window.show();
    if (isWin) {
      if (locked) window.setKiosk(true);
      setTimeout(() => {
        if (window.isDestroyed()) return;
        window.setOpacity(1);
        onRevealed();
      }, REVEAL_MS);
    } else onRevealed();
    window.focus();
  });

  void window.loadURL(`${rendererOrigin()}/interview`);
  return window;
};
