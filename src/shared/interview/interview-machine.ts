import { z } from "zod";
import { questionSchema, scorecardSchema, type Question, type Scorecard } from "./interview.schema";
import {
  END_REASONS,
  TERMINATION_REASONS,
  toEndReason,
  type EndReason,
  type TerminationReason,
} from "./termination";
import { APP_STATES, VIOLATION_CODES, type AppState, type ViolationCode } from "./violation-policy";

export const INTERVIEW_PHASES = [
  "ready",
  "starting",
  "startFailed",
  "active",
  "answering",
  "autoSubmitting",
  "autoSubmitFailed",
  "ended",
] as const;

export type InterviewPhase = (typeof INTERVIEW_PHASES)[number];

export const START_FAILURES = ["network", "server", "unavailable"] as const;

export type StartFailure = (typeof START_FAILURES)[number];

export type InterviewLimits = { strikes: number };

// "network": the computer is not online. "server": it is, but our server can't be reached.
export const OUTAGE_CAUSES = ["network", "server"] as const;

export type OutageCause = (typeof OUTAGE_CAUSES)[number];

// "back" is the moment between reconnecting and the question opening again.
const connectionSchema = z.discriminatedUnion("state", [
  z.strictObject({ state: z.literal("online") }),
  z.strictObject({
    state: z.literal("offline"),
    cause: z.enum(OUTAGE_CAUSES),
    // How much longer the clock waits; 0 once it runs again.
    pauseLeftMs: z.number().min(0),
  }),
  z.strictObject({ state: z.literal("back") }),
]);

export type ConnectionView = z.infer<typeof connectionSchema>;

// A strike, an app closed in time, which costs nothing, or a counted identity mismatch, which
// ends the interview on its own limit.
export type Warning =
  | {
      kind: "strike";
      code: ViolationCode;
      count: number;
      of: number;
      apps: string[];
      app: AppState | null;
    }
  | { kind: "appClosed"; apps: string[] }
  | { kind: "identity"; count: number; of: number };

export type InterviewState = {
  phase: InterviewPhase;
  question: Question | null;
  questionNumber: number;
  totalQuestions: number | null;
  strikes: number;
  disconnects: number;
  warning: Warning | null;
  reason: TerminationReason | null;
  endReason: EndReason | null;
  scorecard: Scorecard | null;
  startFailure: StartFailure | null;
};

export type InterviewEvent =
  | { type: "startRequested" }
  | { type: "started"; question: Question | null; questionNumber: number; total: number | null }
  | { type: "startFailed"; failure: StartFailure }
  | { type: "answerSent" }
  | { type: "answerRejected" }
  | {
      type: "answerAccepted";
      next: Question | null;
      questionNumber: number;
      completed: boolean;
      scorecard: Scorecard | null;
    }
  | { type: "strike"; code: ViolationCode; apps: string[]; app?: AppState | null }
  | { type: "appClosed"; apps: string[] }
  | { type: "identityFlagged"; count: number; of: number }
  | { type: "warningDismissed" }
  | { type: "terminate"; reason: TerminationReason }
  | { type: "disconnected" }
  | { type: "timeUp" }
  | { type: "autoSubmitted"; scorecard: Scorecard | null; serverTerminated: boolean }
  | { type: "autoSubmitFailed" }
  | { type: "autoSubmitRetried" }
  | { type: "autoSubmitDeferred" };

export const initialInterview: InterviewState = {
  phase: "ready",
  question: null,
  questionNumber: 0,
  totalQuestions: null,
  strikes: 0,
  disconnects: 0,
  warning: null,
  reason: null,
  endReason: null,
  scorecard: null,
  startFailure: null,
};

// Phases in which the clock runs and violations count.
export const isLive = (phase: InterviewPhase): boolean =>
  phase === "active" || phase === "answering";

const autoSubmit = (state: InterviewState, reason: TerminationReason): InterviewState =>
  isLive(state.phase) ? { ...state, phase: "autoSubmitting", reason } : state;

// Returns the same object when an event does not apply, so callers can tell.
export const reduceInterview = (
  state: InterviewState,
  event: InterviewEvent,
  limits: InterviewLimits,
): InterviewState => {
  switch (event.type) {
    case "startRequested":
      return state.phase === "ready" || state.phase === "startFailed"
        ? { ...state, phase: "starting", startFailure: null }
        : state;
    case "started":
      return state.phase === "starting"
        ? {
            ...state,
            phase: "active",
            question: event.question,
            questionNumber: event.questionNumber,
            totalQuestions: event.total,
          }
        : state;
    case "startFailed":
      return state.phase === "starting"
        ? { ...state, phase: "startFailed", startFailure: event.failure }
        : state;
    case "answerSent":
      return state.phase === "active" ? { ...state, phase: "answering" } : state;
    case "answerRejected":
      return state.phase === "answering" ? { ...state, phase: "active" } : state;
    case "answerAccepted":
      if (state.phase !== "answering") return state;
      return event.completed
        ? {
            ...state,
            phase: "ended",
            question: null,
            endReason: "completed",
            scorecard: event.scorecard,
          }
        : { ...state, phase: "active", question: event.next, questionNumber: event.questionNumber };
    case "strike": {
      if (!isLive(state.phase)) return state;
      const strikes = state.strikes + 1;
      const warned = {
        ...state,
        strikes,
        warning: {
          kind: "strike" as const,
          code: event.code,
          count: strikes,
          of: limits.strikes,
          apps: event.apps,
          app: event.app ?? null,
        },
      };
      return strikes >= limits.strikes ? autoSubmit(warned, "violation_limit") : warned;
    }
    // Never replaces something that counted.
    case "appClosed": {
      const { warning } = state;
      if (!isLive(state.phase) || (warning && warning.kind !== "appClosed")) return state;
      const apps = [...new Set([...(warning?.apps ?? []), ...event.apps])];
      return { ...state, warning: { kind: "appClosed", apps } };
    }
    // A strike notice outranks it.
    case "identityFlagged":
      return isLive(state.phase) && state.warning?.kind !== "strike"
        ? { ...state, warning: { kind: "identity", count: event.count, of: event.of } }
        : state;
    case "warningDismissed":
      return state.warning ? { ...state, warning: null } : state;
    case "terminate":
      return autoSubmit(state, event.reason);
    // Counted for a reviewer only: losing the internet never ends the interview.
    case "disconnected":
      return isLive(state.phase) ? { ...state, disconnects: state.disconnects + 1 } : state;
    case "timeUp":
      return autoSubmit(state, "time_expired");
    case "autoSubmitted":
      return state.phase === "autoSubmitting" && state.reason
        ? {
            ...state,
            phase: "ended",
            question: null,
            warning: null,
            scorecard: event.scorecard,
            endReason: toEndReason(state.reason, event.serverTerminated),
          }
        : state;
    case "autoSubmitFailed":
      return state.phase === "autoSubmitting" ? { ...state, phase: "autoSubmitFailed" } : state;
    case "autoSubmitRetried":
      return state.phase === "autoSubmitFailed" ? { ...state, phase: "autoSubmitting" } : state;
    case "autoSubmitDeferred":
      return state.phase === "autoSubmitting" || state.phase === "autoSubmitFailed"
        ? { ...state, phase: "ended", question: null, warning: null, endReason: "pending" }
        : state;
    default:
      return state;
  }
};

// What the interview window is shown. The clock is sent as time left, since only main's
// monotonic clock decides when time is up.
export const interviewViewSchema = z.strictObject({
  phase: z.enum(INTERVIEW_PHASES),
  question: questionSchema.nullable(),
  questionNumber: z.number(),
  totalQuestions: z.number().nullable(),
  remainingMs: z.number(),
  clockRunning: z.boolean(),
  // The sign-in ended partway through; nothing sends until the candidate signs in again.
  signInNeeded: z.boolean(),
  strikes: z.number(),
  maxStrikes: z.number(),
  disconnects: z.number(),
  connection: connectionSchema,
  warning: z
    .discriminatedUnion("kind", [
      z.strictObject({
        kind: z.literal("strike"),
        code: z.enum(VIOLATION_CODES),
        count: z.number(),
        of: z.number(),
        apps: z.array(z.string()),
        app: z.enum(APP_STATES).nullable(),
        // Whether the problem was still seen in the last few seconds.
        stillDetected: z.boolean(),
      }),
      z.strictObject({ kind: z.literal("appClosed"), apps: z.array(z.string()) }),
      z.strictObject({ kind: z.literal("identity"), count: z.number(), of: z.number() }),
    ])
    .nullable(),
  reason: z.enum(TERMINATION_REASONS).nullable(),
  endReason: z.enum(END_REASONS).nullable(),
  scorecard: scorecardSchema.nullable(),
  startFailure: z.enum(START_FAILURES).nullable(),
  draft: z.string(),
  practice: z.boolean(),
  pendingOnDisk: z.boolean().nullable(),
  submissionRefused: z.boolean(),
  canRetrySubmission: z.boolean(),
});

export type InterviewView = z.infer<typeof interviewViewSchema>;
