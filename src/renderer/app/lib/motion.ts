import { type Transition, type Variants } from "motion/react";

// Keep in step with --duration-* and --ease-* in app.css. Seconds, as Motion takes them.
export const duration = {
  fast: 0.1,
  base: 0.18,
  slow: 0.24,
  page: 0.3,
  // The two moments a candidate should remember; nothing else passes page.
  photosMeet: 0.6,
  moment: 0.8,
} as const;

export const easeOut = [0.22, 1, 0.36, 1] as const;
export const easeIn = [0.4, 0, 1, 1] as const;

export const spring: Transition = { type: "spring", duration: 0.3, bounce: 0 };

const exitTiming = { duration: duration.base * 0.7, ease: easeIn };

export const fadeRise: Variants = {
  hidden: { opacity: 0, y: 8 },
  shown: { opacity: 1, y: 0, transition: { duration: duration.slow, ease: easeOut } },
  gone: { opacity: 0, y: -4, transition: exitTiming },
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
