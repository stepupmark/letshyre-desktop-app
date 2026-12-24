import { app, BrowserWindow, globalShortcut, screen } from "electron";
import type { ViolationCode } from "@shared/interview/violation-policy";
import type { ForegroundOwner } from "@shared/sentinel/sentinel-protocol";
import { record } from "@main/journal/event-journal";
import { logger } from "@main/platform/logger";

const WATCHDOG_MS = 1000;
// Held together, these always reach the exit dialog; the keyboard hook leaves them alone.
const EMERGENCY_CHORD = "Control+Alt+Shift+E";
// A blur that comes back on its own within this is a toast or a flicker, not the candidate.
const BLUR_GRACE_MS = 1000;
// Windows prompts that take focus without the candidate doing anything: UAC and sign-in, the
// lock screen, Windows Update, Windows Security, SmartScreen, crash reports and toasts.
// The same list as 1.4.x, plus the lock screen.
const SYSTEM_OWNERS = new Set([
  "consent.exe",
  "credentialuibroker.exe",
  "lockapp.exe",
  "logonui.exe",
  "musnotification.exe",
  "musnotificationux.exe",
  "musnotifyicon.exe",
  "securityhealthhost.exe",
  "securityhealthsystray.exe",
  "shellexperiencehost.exe",
  "smartscreen.exe",
  "werfault.exe",
]);
// Fractional scaling rounds window edges by a pixel or so.
const FIT_TOLERANCE = 2;
const isWin = process.platform === "win32";
// A tick this late means main stood still, long enough for the sentinel to have unpinned the
// window behind Electron's back.
const STALL_MS = 5000;

type GuardOptions = {
  onViolation: (code: ViolationCode) => void;
  // True for a program the scan closes and counts by itself, so its focus isn't a second strike.
  onBlockedFocus: (owner: ForegroundOwner) => boolean;
  onEmergency: () => void;
  // Null when the sentinel gave no answer; a null pid when no window has focus.
  foregroundOwner: () => Promise<ForegroundOwner | null>;
  // Our own native dialog over the window, such as the emergency exit.
  dialogOpen: () => boolean;
};

export type FocusLoss = "violation" | "system" | "ours" | "nobody" | "unanswered";

// Who took focus from the interview window decides whether it counts. Any program can be
// renamed, so ours is matched by PID and a Windows prompt has to come from Windows itself.
export const classifyFocusLoss = (owner: ForegroundOwner | null, ownPid: number): FocusLoss => {
  if (!owner) return "unanswered";
  // Windows has no foreground window for a moment while focus moves; nobody took it yet.
  if (owner.pid === null) return "nobody";
  if (owner.pid === ownPid) return "ours";
  if (owner.fromWindows && owner.name && SYSTEM_OWNERS.has(owner.name)) return "system";
  return "violation";
};

type ShieldSpot = { id: number; bounds: Electron.Rectangle };

// Where shields go: every display but the interview's own. Equal keys mean nothing moved.
export const shieldSpots = (
  displays: readonly ShieldSpot[],
  home: number,
): { spots: ShieldSpot[]; key: string } => {
  const spots = displays
    .filter((display) => display.id !== home)
    .map(({ id, bounds }) => ({ id, bounds: { ...bounds } }));
  return { spots, key: JSON.stringify([home, spots]) };
};

// Windows can report kiosk and fullscreen while the window covers only part of the screen.
// A kiosk window reaches past the screen by its invisible resize border, which is fine.
export const coversDisplay = (window: Electron.Rectangle, display: Electron.Rectangle): boolean =>
  window.x <= display.x + FIT_TOLERANCE &&
  window.y <= display.y + FIT_TOLERANCE &&
  window.x + window.width >= display.x + display.width - FIT_TOLERANCE &&
  window.y + window.height >= display.y + display.height - FIT_TOLERANCE;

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
  let shields = new Map<number, BrowserWindow>();
  let shieldKey = "";

  // Metrics change often (scaling, a taskbar moving); shields are only touched when the
  // displays themselves did, and existing ones are moved rather than recreated.
  const rebuildShields = () => {
    if (window.isDestroyed()) return;
    const home = screen.getDisplayMatching(window.getBounds()).id;
    const { spots, key } = shieldSpots(screen.getAllDisplays(), home);
    if (key === shieldKey) return;
    shieldKey = key;
    const next = new Map<number, BrowserWindow>();
    for (const { id, bounds } of spots) {
      const existing = shields.get(id);
      if (existing && !existing.isDestroyed()) existing.setBounds(bounds);
      next.set(id, existing && !existing.isDestroyed() ? existing : createShield(bounds));
    }
    for (const [id, shield] of shields)
      if (!next.has(id) && !shield.isDestroyed()) shield.destroy();
    shields = next;
  };

  // Kiosk is dropped and restored in the same tick, so the watchdog never sees it off.
  const refit = (bounds: Electron.Rectangle) => {
    window.setKiosk(false);
    window.setBounds(bounds);
    window.setKiosk(true);
  };

  // Unplugging the interview's display leaves the window nowhere; it moves to the primary.
  const onDisplayRemoved = (_event: Electron.Event, removed: Electron.Display) => {
    if (!window.isDestroyed()) {
      const { x, y, width, height } = window.getBounds();
      const [cx, cy] = [x + width / 2, y + height / 2];
      const area = removed.bounds;
      const wasHome =
        cx >= area.x && cx < area.x + area.width && cy >= area.y && cy < area.y + area.height;
      if (wasHome) {
        record({ type: "lockdown.rehomed" });
        refit(screen.getPrimaryDisplay().bounds);
        window.focus();
      }
    }
    rebuildShields();
  };

  // While a blur is in its grace period the watchdog does not pull focus back, so a focus
  // that returns was not taken by the candidate.
  let blurred = false;
  let blurs = 0;
  const askOwner = () => options.foregroundOwner().catch(() => null);
  const onBlur = () => {
    if (blurred) return;
    blurred = true;
    const blur = ++blurs;
    let noted = false;
    const check = async (asked: Promise<ForegroundOwner | null>) => {
      const found = await asked;
      if (blur !== blurs) return;
      blurred = false;
      if (window.isDestroyed() || window.isFocused()) return;
      const loss = classifyFocusLoss(found, process.pid);
      // macOS never names the owner, so there a loss that lasts still counts. So does one the
      // sentinel cannot explain, or stopping it would hide every loss.
      const settling = loss === "nobody" && isWin;
      if (loss === "system") record({ type: "lockdown.systemFocus", owner: found?.name });
      else if (loss === "violation" && found && options.onBlockedFocus(found))
        record({ type: "lockdown.blockedFocus", owner: found.name });
      else if (loss !== "ours" && !settling) options.onViolation("focus_lost");
      if (!settling) return;
      if (!noted) record({ type: "lockdown.systemFocus", owner: "nobody" });
      noted = true;
      setTimeout(() => void check(askOwner()), BLUR_GRACE_MS);
    };
    const owner = askOwner();
    setTimeout(() => void check(owner), BLUR_GRACE_MS);
  };
  const onClose = (event: Electron.Event) => {
    event.preventDefault();
    options.onViolation("close_attempt");
  };
  window.on("blur", onBlur);
  window.on("close", onClose);
  screen.on("display-added", rebuildShields);
  screen.on("display-removed", onDisplayRemoved);
  screen.on("display-metrics-changed", rebuildShields);
  rebuildShields();

  if (!globalShortcut.register(EMERGENCY_CHORD, options.onEmergency)) {
    logger.warn("emergency chord is taken by another app");
  }

  // On Windows kiosk is switched on at the first show; before that nothing has drifted.
  let shown = window.isVisible();
  window.once("show", () => (shown = true));
  // Not the candidate's doing, so journaled once per misfit rather than counted as a strike.
  let misfit = false;
  let lastTick = Date.now();

  // The window never blurs again while our exit dialog holds focus, so leaving the dialog for
  // another app is caught here instead. Counted once per escape.
  let checking = false;
  let escaped = false;
  const checkDialogFocus = async () => {
    if (checking) return;
    checking = true;
    try {
      const found = await askOwner();
      if (!found || window.isDestroyed() || !options.dialogOpen()) return;
      if (classifyFocusLoss(found, process.pid) !== "violation" || options.onBlockedFocus(found)) {
        escaped = false;
        return;
      }
      if (!escaped) options.onViolation("focus_lost");
      escaped = true;
      app.focus({ steal: true });
      window.focus();
    } finally {
      checking = false;
    }
  };

  const watchdog = setInterval(() => {
    const now = Date.now();
    const stalled = now - lastTick > STALL_MS;
    lastTick = now;
    if (window.isDestroyed() || !shown) return;
    // Electron caches the pin, so it is dropped and set again rather than checked.
    if (stalled) {
      window.setAlwaysOnTop(false);
      window.setAlwaysOnTop(true, "screen-saver");
    }
    if (window.isMinimized()) {
      window.restore();
      options.onViolation("window_minimize");
    }
    if (!window.isKiosk() || !window.isFullScreen()) {
      window.setKiosk(true);
      window.setFullScreen(true);
      options.onViolation("fullscreen_exit");
    } else if (isWin) {
      const bounds = window.getBounds();
      const display = screen.getDisplayMatching(bounds).bounds;
      const fits = coversDisplay(bounds, display);
      if (!fits && !misfit) record({ type: "lockdown.refit", bounds, display });
      if (!fits) refit(display);
      misfit = !fits;
    }
    if (options.dialogOpen()) void checkDialogFocus();
    else if (!window.isFocused() && !blurred) {
      app.focus({ steal: true });
      window.moveTop();
      window.focus();
    }
  }, WATCHDOG_MS);

  return () => {
    blurs += 1;
    clearInterval(watchdog);
    globalShortcut.unregister(EMERGENCY_CHORD);
    screen.off("display-added", rebuildShields);
    screen.off("display-removed", onDisplayRemoved);
    screen.off("display-metrics-changed", rebuildShields);
    if (!window.isDestroyed()) {
      window.off("blur", onBlur);
      window.off("close", onClose);
    }
    for (const shield of shields.values()) if (!shield.isDestroyed()) shield.destroy();
    shields = new Map();
  };
};
