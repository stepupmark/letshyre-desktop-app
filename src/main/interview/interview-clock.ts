import { performance } from "node:perf_hooks";

// Monotonic, so changing the system clock cannot buy more time. The controller pauses it
// while the server works on an answer, so a slow server does not cost the candidate.
export const createInterviewClock = (durationMs: number, onTimeUp: () => void) => {
  let usedMs = 0;
  let runningSince: number | null = null;
  let timer: NodeJS.Timeout | null = null;
  let pauseLimit: NodeJS.Timeout | null = null;

  const elapsedMs = (): number =>
    usedMs + (runningSince === null ? 0 : performance.now() - runningSince);

  const remainingMs = (): number => Math.max(0, Math.round(durationMs - elapsedMs()));

  const clearPauseLimit = (): void => {
    if (pauseLimit) clearTimeout(pauseLimit);
    pauseLimit = null;
  };

  const run = (): void => {
    clearPauseLimit();
    if (runningSince !== null) return;
    runningSince = performance.now();
    timer = setTimeout(onTimeUp, remainingMs());
  };

  const pause = (): void => {
    clearPauseLimit();
    if (runningSince === null) return;
    usedMs += performance.now() - runningSince;
    runningSince = null;
    if (timer) clearTimeout(timer);
    timer = null;
  };

  // Runs again by itself after `limitMs`, so nothing can hold the clock for good.
  const pauseFor = (limitMs: number, onLimit: () => void): void => {
    pause();
    pauseLimit = setTimeout(() => {
      run();
      onLimit();
    }, limitMs);
  };

  // Takes time that has already gone; it never gives any back.
  const charge = (ms: number): void => {
    const running = runningSince !== null;
    // Pausing again would drop the limit that ends the pause.
    if (running) pause();
    usedMs += Math.max(0, ms);
    if (running) run();
  };

  return { remainingMs, run, pause, pauseFor, charge, isRunning: () => runningSince !== null };
};
