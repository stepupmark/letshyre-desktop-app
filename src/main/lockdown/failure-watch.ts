const LIMIT = 3;
const WINDOW_MS = 60_000;

let failures: number[] = [];
let onPileUp: (() => void) | null = null;

// Armed while the machine is locked. It fires once per lock: after the candidate chooses to
// stay, the emergency chord and the sentinel's hang release are still there.
export const watchLockFailures = (listener: () => void): (() => void) => {
  failures = [];
  onPileUp = listener;
  return () => {
    if (onPileUp === listener) onPileUp = null;
    failures = [];
  };
};

// For failures that leave the lock or the session half done: a throw that escaped a timer or
// event handler, or a session listener that failed. Rejected promises are mostly network and
// disk calls nobody awaited, and don't count.
export const noteLockFailure = (now = Date.now()): void => {
  if (!onPileUp) return;
  failures = [...failures.filter((at) => now - at < WINDOW_MS), now];
  if (failures.length < LIMIT) return;
  const listener = onPileUp;
  onPileUp = null;
  failures = [];
  listener();
};
