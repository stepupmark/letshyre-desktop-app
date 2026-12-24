import { performance } from "node:perf_hooks";

// Check-ins that fail in a row before they count as one disconnect.
export const MISSES_PER_DISCONNECT = 2;

// A connection that drops again this soon after coming back is still the same trouble.
export const SAME_DROP_MS = 120_000;

export type CheckInChange =
  { type: "disconnected"; counts: boolean } | { type: "reconnected"; offlineMs: number } | null;

// Counts missed check-ins, heartbeats or probes alike. One disconnect per run of misses.
export const createMissCounter = (now: () => number = () => performance.now()) => {
  let misses = 0;
  let downSince = 0;
  let backAt = -Infinity;
  return {
    observe: (reached: boolean): CheckInChange => {
      if (!reached) {
        misses += 1;
        if (misses === 1) downSince = now();
        return misses === MISSES_PER_DISCONNECT
          ? { type: "disconnected", counts: downSince - backAt >= SAME_DROP_MS }
          : null;
      }
      const wasDown = misses >= MISSES_PER_DISCONNECT;
      misses = 0;
      if (!wasDown) return null;
      backAt = now();
      return { type: "reconnected", offlineMs: Math.round(backAt - downSince) };
    },
    isOnline: (): boolean => misses === 0,
    isDown: (): boolean => misses >= MISSES_PER_DISCONNECT,
  };
};

// The server's clock is the authority but only ever takes time away: the extra time to
// charge when it says less is left than ours does. A second of slack absorbs the round trip.
export const deadlineCorrectionMs = (localRemainingMs: number, serverRemainingMs: number) =>
  serverRemainingMs < localRemainingMs - 1000 ? localRemainingMs - serverRemainingMs : 0;
