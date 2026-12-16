import { z } from "zod";

export const SESSION_STEPS = [
  "idle",
  "authenticated",
  "security",
  "permissions",
  "identity",
  "role",
  "rules",
  "locked",
  "interviewing",
  "submitting",
  "done",
] as const;

export type SessionStep = (typeof SESSION_STEPS)[number];

export const SETUP_STEPS = [
  "authenticated",
  "security",
  "permissions",
  "identity",
  "role",
  "rules",
] as const satisfies readonly SessionStep[];

export const authUserSchema = z.strictObject({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: z.string(),
});

export type AuthUser = z.infer<typeof authUserSchema>;

export const sessionSnapshotSchema = z.strictObject({
  step: z.enum(SESSION_STEPS),
  user: authUserSchema.nullable(),
  // A practice run: the same setup and a short mock interview that uses no attempt.
  practice: z.boolean(),
});

export type SessionSnapshot = z.infer<typeof sessionSnapshotSchema>;

export type SessionEvent =
  | { type: "loggedIn"; user: AuthUser }
  | { type: "loggedOut" }
  | { type: "advanced"; to: SessionStep }
  | { type: "practiceChosen"; on: boolean }
  | { type: "setupLeft" }
  | { type: "steppedBack" }
  | { type: "lockReleased" }
  | { type: "restarted" };

export const initialSession: SessionSnapshot = { step: "idle", user: null, practice: false };

export type SetupStep = (typeof SETUP_STEPS)[number];

export const isSetupStep = (step: SessionStep): step is SetupStep =>
  (SETUP_STEPS as readonly SessionStep[]).includes(step);

const nextStep = (step: SessionStep): SessionStep | undefined =>
  SESSION_STEPS[SESSION_STEPS.indexOf(step) + 1];

// The setup steps a candidate may step back from, one at a time. The security check goes
// back by leaving setup; nothing past the rules goes back at all.
export const BACK_STEPS = [
  "permissions",
  "identity",
  "role",
  "rules",
] as const satisfies readonly SessionStep[];

export type BackStep = (typeof BACK_STEPS)[number];

export const isBackStep = (step: SessionStep): step is BackStep =>
  (BACK_STEPS as readonly SessionStep[]).includes(step);

// Returns the same object when an event is not allowed, so callers can tell.
export const reduceSession = (state: SessionSnapshot, event: SessionEvent): SessionSnapshot => {
  switch (event.type) {
    case "loggedIn":
      return state.step === "idle"
        ? { step: "authenticated", user: event.user, practice: false }
        : state;
    case "loggedOut":
      return isSetupStep(state.step) || state.step === "done" ? initialSession : state;
    case "advanced":
      return state.step !== "idle" && event.to === nextStep(state.step)
        ? { ...state, step: event.to }
        : state;
    case "practiceChosen":
      return state.step === "authenticated" && state.practice !== event.on
        ? { ...state, practice: event.on }
        : state;
    case "setupLeft":
      return isSetupStep(state.step) ? { ...state, step: "authenticated", practice: false } : state;
    // Evidence is kept, and every forward move is checked against it again.
    case "steppedBack":
      return isBackStep(state.step)
        ? { ...state, step: SESSION_STEPS[SESSION_STEPS.indexOf(state.step) - 1] ?? state.step }
        : state;
    // Leaving the interview window before the interview started uses no attempt.
    case "lockReleased":
      return state.step === "locked" ? { ...state, step: "authenticated", practice: false } : state;
    case "restarted":
      return state.step === "done" ? { ...state, step: "authenticated", practice: false } : state;
    default:
      return state;
  }
};
