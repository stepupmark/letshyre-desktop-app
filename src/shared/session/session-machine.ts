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
});

export type SessionSnapshot = z.infer<typeof sessionSnapshotSchema>;

export type SessionEvent =
  | { type: "loggedIn"; user: AuthUser }
  | { type: "loggedOut" }
  | { type: "advanced"; to: SessionStep }
  | { type: "setupLeft" }
  | { type: "lockReleased" }
  | { type: "restarted" };

export const initialSession: SessionSnapshot = { step: "idle", user: null };

const isSetupStep = (step: SessionStep): boolean =>
  (SETUP_STEPS as readonly SessionStep[]).includes(step);

const nextStep = (step: SessionStep): SessionStep | undefined =>
  SESSION_STEPS[SESSION_STEPS.indexOf(step) + 1];

// Returns the same object when an event is not allowed, so callers can tell.
export const reduceSession = (state: SessionSnapshot, event: SessionEvent): SessionSnapshot => {
  switch (event.type) {
    case "loggedIn":
      return state.step === "idle" ? { step: "authenticated", user: event.user } : state;
    case "loggedOut":
      return isSetupStep(state.step) || state.step === "done" ? initialSession : state;
    case "advanced":
      return state.step !== "idle" && event.to === nextStep(state.step)
        ? { ...state, step: event.to }
        : state;
    case "setupLeft":
      return isSetupStep(state.step) ? { ...state, step: "authenticated" } : state;
    // Leaving the interview window before the interview started uses no attempt.
    case "lockReleased":
      return state.step === "locked" ? { ...state, step: "authenticated" } : state;
    case "restarted":
      return state.step === "done" ? { ...state, step: "authenticated" } : state;
    default:
      return state;
  }
};
