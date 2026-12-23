import { stagger as staggerBy, type Transition, type Variants } from "motion/react";

// Keep in step with --duration-* and --ease-* in app.css. Seconds, as Motion takes them.
export const duration = {
  fast: 0.1,
  base: 0.18,
  slow: 0.24,
  page: 0.3,
  // The three moments a candidate should remember; nothing else passes page.
  photosMeet: 0.6,
  door: 0.48,
  moment: 0.8,
} as const;

export const easeOut = [0.22, 1, 0.36, 1] as const;
export const easeIn = [0.4, 0, 1, 1] as const;

export const spring: Transition = { type: "spring", duration: 0.3, bounce: 0 };
// Only for a state that just succeeded.
export const successSpring: Transition = { type: "spring", duration: 0.35, bounce: 0.15 };

const exitTiming = { duration: duration.base * 0.7, ease: easeIn };

export const fadeRise: Variants = {
  hidden: { opacity: 0, y: 8 },
  shown: { opacity: 1, y: 0, transition: { duration: duration.slow, ease: easeOut } },
  gone: { opacity: 0, y: -4, transition: exitTiming },
};

export const pop: Variants = {
  hidden: { opacity: 0, scale: 0.96 },
  shown: { opacity: 1, scale: 1, transition: successSpring },
  gone: { opacity: 0, scale: 0.96, transition: exitTiming },
};

// direction is 1 forward or -1 back, already flipped for right-to-left by the caller.
const SLIDE_BY = 12;

export const slide: Variants = {
  hidden: (direction: number) => ({ opacity: 0, x: direction * SLIDE_BY }),
  shown: { opacity: 1, x: 0, transition: { duration: duration.slow, ease: easeOut } },
  gone: (direction: number) => ({
    opacity: 0,
    x: (-direction * SLIDE_BY) / 2,
    transition: exitTiming,
  }),
};

export const stagger = (each = 0.04, wait = 0): Variants => ({
  hidden: {},
  shown: { transition: { delayChildren: staggerBy(each, { startDelay: wait }) } },
});
