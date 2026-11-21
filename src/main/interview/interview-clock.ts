import { performance } from "node:perf_hooks";

// Monotonic, so changing the system clock cannot buy more time. The controller pauses it
// while the server works on an answer, so a slow server does not cost the candidate.
export const createInterviewClock = (durationMs: number, onTimeUp: () => void) => {
  let usedMs = 0;
  let runningSince: number | null = null;
  let timer: NodeJS.Timeout | null = null;

  const elapsedMs = (): number =>
    usedMs + (runningSince === null ? 0 : performance.now() - runningSince);

  const remainingMs = (): number => Math.max(0, Math.round(durationMs - elapsedMs()));

  const run = (): void => {
    if (runningSince !== null) return;
    runningSince = performance.now();
    timer = setTimeout(onTimeUp, remainingMs());
  };

  const pause = (): void => {
    if (runningSince === null) return;
    usedMs += performance.now() - runningSince;
    runningSince = null;
    if (timer) clearTimeout(timer);
    timer = null;
  };

  // Takes time that has already gone; it never gives any back.
  const charge = (ms: number): void => {
    const running = runningSince !== null;
    pause();
    usedMs += Math.max(0, ms);
    if (running) run();
  };

  return { remainingMs, run, pause, charge, isRunning: () => runningSince !== null };
};
