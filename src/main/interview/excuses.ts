import { performance } from "node:perf_hooks";
import type { ViolationCode } from "@shared/interview/violation-policy";

const WAKE_MS = 30_000;
const PART_OF_ABSENCE: ReadonlySet<ViolationCode> = new Set(["camera_lost", "focus_lost"]);
// Windows can drop full screen by itself, for example on a graphics driver reset.
const WINDOW_SLIPS: ReadonlySet<ViolationCode> = new Set(["fullscreen_exit", "window_minimize"]);
const SLIP_RESTORE_MS = 5000;
const SLIP_REPEAT_MS = 60_000;
const MAX_FREE_SLIPS = 2;

// What a computer does by itself is recorded for a reviewer instead of counted.
export const createExcuses = () => {
  let away = false;
  let wakingUntil = -Infinity;
  let counted = false;
  let slippedAt = -Infinity;
  let slips = 0;

  return {
    // Only an absence that cost a strike excuses the next one, or a chain of them would be free.
    left: (struck: boolean): void => {
      away = true;
      counted = struck;
    },

    cameBack: (): void => {
      away = false;
      wakingUntil = performance.now() + WAKE_MS;
    },

    covers: (code: ViolationCode): boolean => {
      const now = performance.now();
      if (PART_OF_ABSENCE.has(code)) return away || now < wakingUntil;
      if (code === "system_suspend") return counted && now < wakingUntil;
      if (!WINDOW_SLIPS.has(code)) return false;
      const since = now - slippedAt;
      if (since < SLIP_RESTORE_MS) return true;
      if (since < SLIP_REPEAT_MS || slips >= MAX_FREE_SLIPS) return false;
      slips += 1;
      slippedAt = now;
      return true;
    },
  };
};
