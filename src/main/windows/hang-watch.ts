import type { BrowserWindow } from "electron";
import { record } from "@main/journal/event-journal";
import { logger } from "@main/platform/logger";

// Chromium reports a hang about 15 s after input goes unanswered, and never while DevTools is
// open; this long on top means it is not coming back.
const HUNG_MS = 10_000;

// A page that stops answering is crashed on purpose, so the window's crash handler reloads it.
export const crashWhenHung = (window: BrowserWindow, role: "setup" | "interview"): void => {
  let timer: NodeJS.Timeout | null = null;
  const clear = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };
  window.on("unresponsive", () => {
    if (timer) return;
    logger.warn(`${role} page stopped responding`);
    record({ type: "window.unresponsive", role });
    timer = setTimeout(() => {
      timer = null;
      if (window.isDestroyed()) return;
      record({ type: "window.hungReload", role });
      window.webContents.forcefullyCrashRenderer();
    }, HUNG_MS);
  });
  window.on("responsive", clear);
  window.once("closed", clear);
};
