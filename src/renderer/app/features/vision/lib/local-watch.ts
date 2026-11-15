// What the on-device watches make of each result (the site's useLocalFaceWatch and
// useLocalObjectWatch). They never strike: a change only asks main for a cloud check now
// instead of at the next five-second tick.

// A reading has to hold this many samples in a row, so one stray detection asks nothing.
const HOLD = 2;
const PHONE_AT = 0.5;
// Watches slower than these, five times running, step the device tier down.
const FACE_BUDGET_MS = 150;
const PHONE_BUDGET_MS = 1000;
const SLOW_RUN = 5;

type Faces = "none" | "one" | "multiple";

const facesOf = (count: number): Faces => (count === 0 ? "none" : count === 1 ? "one" : "multiple");

export type WatchResult = { faces: number; phone: number | null; ms: number };

export const createLocalWatch = () => {
  let stable: Faces | null = null;
  let candidate: Faces | null = null;
  let held = 0;
  let phoneHeld = 0;
  let phoneShown = false;
  let slow = 0;

  return {
    // Whether the result should trigger a cloud check, and whether the watch is too slow.
    observe: ({ faces, phone, ms }: WatchResult): { trigger: boolean; tooSlow: boolean } => {
      const count = facesOf(faces);
      held = count === candidate ? held + 1 : 1;
      candidate = count;
      let trigger = false;
      if (held === HOLD && count !== stable) {
        // The first stable reading is the baseline, not a change.
        trigger = stable !== null && count !== "one";
        stable = count;
      }

      if (phone !== null) {
        phoneHeld = phone >= PHONE_AT ? phoneHeld + 1 : 0;
        if (phoneHeld === 0) phoneShown = false;
        if (phoneHeld >= HOLD && !phoneShown) {
          phoneShown = true;
          trigger = true;
        }
      }

      const budget = phone === null ? FACE_BUDGET_MS : PHONE_BUDGET_MS;
      slow = ms > budget ? slow + 1 : 0;
      const tooSlow = slow >= SLOW_RUN;
      if (tooSlow) slow = 0;
      return { trigger, tooSlow };
    },
  };
};
