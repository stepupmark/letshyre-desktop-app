import { performance } from "node:perf_hooks";
import { isAxiosError } from "axios";
import { net } from "electron";
import type { AnswerInput } from "@shared/interview/interview.schema";
import {
  initialInterview,
  isLive,
  reduceInterview,
  type InterviewEvent,
  type InterviewLimits,
  type InterviewState,
  type InterviewView,
  type StartFailure,
} from "@shared/interview/interview-machine";
import {
  admitViolation,
  emptyLedger,
  type ViolationCode,
  type ViolationDecision,
  type ViolationLedger,
} from "@shared/interview/violation-policy";
import type { TerminationReason } from "@shared/interview/termination";
import type { RoleChoice } from "@shared/setup/setup.schema";
import type { InterviewApi, InterviewIds } from "@main/api/interview.api";
import { record } from "@main/journal/event-journal";
import { logger } from "@main/platform/logger";
import { dispatchSession, getSession } from "@main/session/session-store";

const NETWORK_POLL_MS = 2000;
const AUTO_SUBMIT_RETRY_MS = 10_000;
const START_RETRY_DELAY_MS = 3000;

type ControllerOptions = {
  api: InterviewApi;
  limits: InterviewLimits;
  durationMs: number;
  getRoleChoice: () => RoleChoice | null;
  onChange: (view: InterviewView) => void;
  // Live from the first question until the interview is submitted.
  onLiveChange: (live: boolean) => void;
};

const startFailureOf = (error: unknown): StartFailure => {
  if (!isAxiosError(error)) return "unavailable";
  if (!error.response) return "network";
  return error.response.status >= 500 ? "server" : "unavailable";
};

const isRetryable = (failure: StartFailure): boolean => failure !== "unavailable";

const LOCKED_STEPS = ["locked", "interviewing", "submitting", "done"] as const;

// Walks the session forward one step at a time, as the session machine only allows.
const advanceTo = (step: (typeof LOCKED_STEPS)[number]): void => {
  for (;;) {
    const at = (LOCKED_STEPS as readonly string[]).indexOf(getSession().step);
    const next = LOCKED_STEPS[at + 1];
    if (at < 0 || at >= LOCKED_STEPS.indexOf(step) || !next) return;
    if (!dispatchSession({ type: "advanced", to: next })) return;
  }
};

export const createInterviewController = (options: ControllerOptions) => {
  const { api, limits, durationMs } = options;
  let state: InterviewState = initialInterview;
  let ledger: ViolationLedger = emptyLedger;
  let ids: InterviewIds | null = null;
  let deadline: number | null = null;
  let draft = "";
  let clock: NodeJS.Timeout | null = null;
  let network: NodeJS.Timeout | null = null;
  let retry: NodeJS.Timeout | null = null;
  let wasOnline = true;

  const remainingMs = (): number =>
    deadline === null ? durationMs : Math.max(0, Math.round(deadline - performance.now()));

  const view = (): InterviewView => ({
    phase: state.phase,
    question: state.question,
    questionNumber: state.questionNumber,
    totalQuestions: state.totalQuestions,
    remainingMs: remainingMs(),
    strikes: state.strikes,
    maxStrikes: limits.strikes,
    disconnects: state.disconnects,
    maxDisconnects: limits.disconnects,
    warning: state.warning,
    reason: state.reason,
    endReason: state.endReason,
    scorecard: state.scorecard,
    startFailure: state.startFailure,
    draft,
  });

  const stopTimers = () => {
    for (const timer of [clock, network, retry]) if (timer) clearTimeout(timer);
    clock = network = retry = null;
  };

  const startTimers = () => {
    // Monotonic, so changing the system clock cannot buy more time.
    deadline = performance.now() + durationMs;
    clock = setTimeout(() => dispatch({ type: "timeUp" }), durationMs);
    wasOnline = net.isOnline();
    network = setInterval(() => {
      const online = net.isOnline();
      if (wasOnline && !online) dispatch({ type: "disconnected" });
      if (!wasOnline && online && state.phase === "autoSubmitFailed")
        dispatch({ type: "autoSubmitRetried" });
      wasOnline = online;
    }, NETWORK_POLL_MS);
  };

  const sendAutoSubmit = async () => {
    if (!ids || !state.reason) return;
    try {
      const result = await api.autoSubmit(ids, state.reason, draft);
      dispatch({
        type: "autoSubmitted",
        scorecard: result.scorecard,
        serverTerminated: result.terminated,
      });
    } catch (error) {
      logger.warn("auto-submit failed", error);
      dispatch({ type: "autoSubmitFailed" });
    }
  };

  const onEnter = (previous: InterviewState) => {
    if (previous.phase === state.phase) return;
    record({ type: "interview.phase", phase: state.phase, reason: state.reason });
    switch (state.phase) {
      case "active":
        if (previous.phase === "starting") {
          startTimers();
          advanceTo("interviewing");
          options.onLiveChange(true);
        }
        return;
      case "autoSubmitting":
        advanceTo("submitting");
        options.onLiveChange(false);
        if (clock) clearTimeout(clock);
        void sendAutoSubmit();
        return;
      case "autoSubmitFailed":
        retry = setTimeout(() => dispatch({ type: "autoSubmitRetried" }), AUTO_SUBMIT_RETRY_MS);
        return;
      case "ended":
        stopTimers();
        options.onLiveChange(false);
        advanceTo("done");
        return;
      default:
        return;
    }
  };

  function dispatch(event: InterviewEvent): void {
    const previous = state;
    state = reduceInterview(state, event, limits);
    if (state === previous) return;
    if (event.type === "answerAccepted") draft = "";
    onEnter(previous);
    options.onChange(view());
  }

  const requestStart = async () => {
    try {
      return await api.start(options.getRoleChoice());
    } catch (error) {
      if (!isRetryable(startFailureOf(error))) throw error;
      await new Promise((resolve) => setTimeout(resolve, START_RETRY_DELAY_MS));
      return api.start(options.getRoleChoice());
    }
  };

  return {
    view,

    begin: async (): Promise<void> => {
      if (state.phase !== "ready" && state.phase !== "startFailed") return;
      dispatch({ type: "startRequested" });
      try {
        const started = await requestStart();
        ids = { interviewId: started.interviewId, sessionId: started.sessionId };
        record({ type: "interview.started", sessionId: started.sessionId });
        dispatch({
          type: "started",
          question: started.question,
          questionNumber: started.questionNumber,
          total: started.total,
        });
      } catch (error) {
        logger.warn("interview start failed", error);
        dispatch({ type: "startFailed", failure: startFailureOf(error) });
      }
    },

    // Throws when the server did not take the answer, so the page can offer a retry.
    answer: async (input: AnswerInput): Promise<void> => {
      if (!ids || state.phase !== "active") return;
      dispatch({ type: "answerSent" });
      try {
        const body =
          input.kind === "text"
            ? { answer: input.answer }
            : {
                audioDataUrl: `data:${input.mimeType};base64,${Buffer.from(input.audio).toString("base64")}`,
              };
        const reply = await api.answer(ids, body);
        dispatch({
          type: "answerAccepted",
          next: reply.next,
          questionNumber: reply.questionNumber ?? state.questionNumber + 1,
          completed: reply.completed,
          scorecard: reply.scorecard,
        });
      } catch (error) {
        dispatch({ type: "answerRejected" });
        throw error;
      }
    },

    saveDraft: (text: string): void => {
      if (isLive(state.phase)) draft = text;
    },

    report: (code: ViolationCode, apps: string[]): ViolationDecision | null => {
      if (!isLive(state.phase)) return null;
      const admitted = admitViolation(ledger, code, Date.now());
      ledger = admitted.ledger;
      record({ type: "interview.violation", code, decision: admitted.decision, apps });
      if (admitted.decision === "terminate")
        dispatch({ type: "terminate", reason: "electron_security" });
      if (admitted.decision === "strike") dispatch({ type: "strike", code, apps });
      return admitted.decision;
    },

    flagIdentity: (count: number, of: number): void =>
      dispatch({ type: "identityFlagged", count, of }),

    dismissWarning: (): void => dispatch({ type: "warningDismissed" }),

    retrySubmit: (): void => dispatch({ type: "autoSubmitRetried" }),

    exit: (): void => dispatch({ type: "terminate", reason: "candidate_exit" }),

    sessionId: (): string | null => ids?.sessionId ?? null,

    interviewId: (): string | null => ids?.interviewId ?? null,

    endFor: (reason: TerminationReason): void => dispatch({ type: "terminate", reason }),

    isStarted: (): boolean => state.phase !== "ready" && state.phase !== "startFailed",

    dispose: (): void => stopTimers(),
  };
};

export type InterviewController = ReturnType<typeof createInterviewController>;
