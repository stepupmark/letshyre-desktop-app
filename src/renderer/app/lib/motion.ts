import { stagger as staggerBy, type Transition, type Variants } from "motion/react";

// The app's whole motion vocabulary. CSS uses the same values through --duration-* and --ease-*
// in app.css; keep the two in step. Every animation either orients (what changed), confirms
// (it worked) or asks for attention (act on this). See docs/conventions.md.

// Seconds, as Motion takes them.
export const duration = {
  instant: 0.1,
  quick: 0.18,
  base: 0.24,
  page: 0.3,
  moment: 0.8,
} as const;

// Starts fast and settles: reads as an immediate response.
export const easeOut = [0.22, 1, 0.36, 1] as const;
// Leaves quietly; exits run shorter than entrances.
export const easeIn = [0.4, 0, 1, 1] as const;

// Size and position changes. No bounce: things arrive, they do not wobble.
export const spring: Transition = { type: "spring", duration: 0.3, bounce: 0 };
// Only for a state that just succeeded (a tick, a granted permission).
export const successSpring: Transition = { type: "spring", duration: 0.35, bounce: 0.15 };

const exitTiming = { duration: duration.quick * 0.7, ease: easeIn };

// Content arriving: a short rise into place.
export const fadeRise: Variants = {
  hidden: { opacity: 0, y: 8 },
  shown: { opacity: 1, y: 0, transition: { duration: duration.base, ease: easeOut } },
  gone: { opacity: 0, y: -4, transition: exitTiming },
};

// Small things appearing in place: icons, ticks, badges of state.
export const pop: Variants = {
  hidden: { opacity: 0, scale: 0.96 },
  shown: { opacity: 1, scale: 1, transition: successSpring },
  gone: { opacity: 0, scale: 0.96, transition: exitTiming },
};

// Stage changes that have a direction: 1 moves forward, -1 back, already flipped for
// right-to-left by the caller.
const SLIDE_BY = 12;

export const slide: Variants = {
  hidden: (direction: number) => ({ opacity: 0, x: direction * SLIDE_BY }),
  shown: { opacity: 1, x: 0, transition: { duration: duration.base, ease: easeOut } },
  gone: (direction: number) => ({
    opacity: 0,
    x: (-direction * SLIDE_BY) / 2,
    transition: exitTiming,
  }),
};

// Children of a Reveal come in one after another, never all at once.
export const stagger = (each = 0.04, wait = 0): Variants => ({
  hidden: {},
  shown: { transition: { delayChildren: staggerBy(each, { startDelay: wait }) } },
});
