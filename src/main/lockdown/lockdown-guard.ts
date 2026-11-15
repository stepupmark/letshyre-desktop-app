import { app, BrowserWindow, globalShortcut, screen } from "electron";
import type { ViolationCode } from "@shared/interview/violation-policy";
import { logger } from "@main/platform/logger";

const WATCHDOG_MS = 1000;
// Held together, these always reach the exit dialog; the keyboard hook leaves them alone.
const EMERGENCY_CHORD = "Control+Alt+Shift+E";

type GuardOptions = {
  onViolation: (code: ViolationCode) => void;
  onEmergency: () => void;
};

// Black windows over every display the interview is not on.
const createShield = (bounds: Electron.Rectangle): BrowserWindow => {
  const shield = new BrowserWindow({
    ...bounds,
    show: false,
    frame: false,
    focusable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    movable: false,
    resizable: false,
    backgroundColor: "#000000",
    webPreferences: { sandbox: true, contextIsolation: true, javascript: false },
  });
  shield.setAlwaysOnTop(true, "screen-saver");
  shield.setContentProtection(true);
  shield.showInactive();
  return shield;
};

// Keeps the interview window locked: re-applies kiosk, fullscreen and focus on drift, and
// reports each drift as a violation.
export const startLockdownGuard = (window: BrowserWindow, options: GuardOptions) => {
  let shields: BrowserWindow[] = [];

  const rebuildShields = () => {
    for (const shield of shields) if (!shield.isDestroyed()) shield.destroy();
    if (window.isDestroyed()) return;
    const home = screen.getDisplayMatching(window.getBounds()).id;
    shields = screen
      .getAllDisplays()
      .filter((display) => display.id !== home)
      .map((display) => createShield(display.bounds));
  };

  const onBlur = () => options.onViolation("focus_lost");
  const onClose = (event: Electron.Event) => {
    event.preventDefault();
    options.onViolation("close_attempt");
  };
  window.on("blur", onBlur);
  window.on("close", onClose);
  screen.on("display-added", rebuildShields);
  screen.on("display-removed", rebuildShields);
  screen.on("display-metrics-changed", rebuildShields);
  rebuildShields();

  if (!globalShortcut.register(EMERGENCY_CHORD, options.onEmergency)) {
    logger.warn("emergency chord is taken by another app");
  }

  const watchdog = setInterval(() => {
    if (window.isDestroyed()) return;
    if (window.isMinimized()) {
      window.restore();
      options.onViolation("window_minimize");
    }
    if (!window.isKiosk() || !window.isFullScreen()) {
      window.setKiosk(true);
      window.setFullScreen(true);
      options.onViolation("fullscreen_exit");
    }
    if (!window.isFocused()) {
      app.focus({ steal: true });
      window.moveTop();
      window.focus();
    }
  }, WATCHDOG_MS);

  return () => {
    clearInterval(watchdog);
    globalShortcut.unregister(EMERGENCY_CHORD);
    screen.off("display-added", rebuildShields);
    screen.off("display-removed", rebuildShields);
    screen.off("display-metrics-changed", rebuildShields);
    if (!window.isDestroyed()) {
      window.off("blur", onBlur);
      window.off("close", onClose);
    }
    for (const shield of shields) if (!shield.isDestroyed()) shield.destroy();
    shields = [];
  };
};
