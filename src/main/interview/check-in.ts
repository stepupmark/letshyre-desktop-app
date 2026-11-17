// Check-ins that fail in a row before they count as one disconnect.
export const MISSES_PER_DISCONNECT = 2;

export type CheckInChange = "disconnected" | "reconnected" | null;

// Counts missed check-ins, heartbeats or probes alike. One disconnect per run of misses.
export const createMissCounter = () => {
  let misses = 0;
  return {
    observe: (reached: boolean): CheckInChange => {
      if (!reached) {
        misses += 1;
        return misses === MISSES_PER_DISCONNECT ? "disconnected" : null;
      }
      const wasDown = misses >= MISSES_PER_DISCONNECT;
      misses = 0;
      return wasDown ? "reconnected" : null;
    },
    isOnline: (): boolean => misses === 0,
  };
};

// The server's clock is the authority but only ever takes time away: the extra time to
// charge when it says less is left than ours does. A second of slack absorbs the round trip.
export const deadlineCorrectionMs = (localRemainingMs: number, serverRemainingMs: number) =>
  serverRemainingMs < localRemainingMs - 1000 ? localRemainingMs - serverRemainingMs : 0;
