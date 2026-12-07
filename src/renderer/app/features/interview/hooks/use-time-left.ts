import { useSyncExternalStore } from "react";

export type ClockProps = { remainingMs: number; receivedAt: number; running: boolean };

const TICK_MS = 500;
const listeners = new Set<() => void>();
let now = performance.now();
let timer: ReturnType<typeof setInterval> | undefined;

// One ticker for every part of the clock, so the timer, its warning and its announcements
// never disagree about the time left.
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  if (listeners.size === 1) {
    now = performance.now();
    timer = setInterval(() => {
      now = performance.now();
      for (const each of listeners) each();
    }, TICK_MS);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) clearInterval(timer);
  };
};

const stopped = () => () => undefined;

// Display only: main's own clock decides when time is up.
export function useTimeLeft({ remainingMs, receivedAt, running }: ClockProps): number {
  const at = useSyncExternalStore(running ? subscribe : stopped, () => now);
  if (!running) return remainingMs;
  return Math.max(0, remainingMs - Math.max(0, at - receivedAt));
}
