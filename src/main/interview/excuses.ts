import { performance } from "node:perf_hooks";
import type { ViolationCode } from "@shared/interview/violation-policy";

const WAKE_MS = 30_000;
const AFTER_WAKING: ReadonlySet<ViolationCode> = new Set([
  "camera_lost",
  "system_suspend",
  "focus_lost",
]);
// Windows can drop full screen by itself, for example on a graphics driver reset.
const WINDOW_SLIPS: ReadonlySet<ViolationCode> = new Set(["fullscreen_exit", "window_minimize"]);
const SLIP_RESTORE_MS = 5000;
const SLIP_REPEAT_MS = 60_000;

// What a computer does by itself is recorded for a reviewer instead of counted.
export const createExcuses = () => {
  let wakingUntil = -Infinity;
  let slippedAt = -Infinity;

  return {
    // Not extended by a second sleep, or repeating one would never count.
    woke: (): void => {
      const now = performance.now();
      if (now >= wakingUntil) wakingUntil = now + WAKE_MS;
    },

    covers: (code: ViolationCode): boolean => {
      const now = performance.now();
      if (AFTER_WAKING.has(code)) return now < wakingUntil;
      if (!WINDOW_SLIPS.has(code)) return false;
      const since = now - slippedAt;
      if (since >= SLIP_REPEAT_MS) slippedAt = now;
      return since < SLIP_RESTORE_MS || since >= SLIP_REPEAT_MS;
    },
  };
};
