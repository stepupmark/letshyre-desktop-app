import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import { isAxiosError } from "axios";
import type {
  AnswerInput,
  DraftInput,
  VoiceDraftInput,
  VoiceTake,
} from "@shared/interview/interview.schema";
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
  VIOLATION_COOLDOWN_MS,
  type RuleMode,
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
import { UNSUPPORTED, type Heartbeat } from "@main/api/contract.api";
import { createMissCounter, deadlineCorrectionMs } from "./check-in";
import { clearPendingSubmission, savePendingSubmission } from "./pending-submission";

const NETWORK_PROBE_MS = 5000;
const HEARTBEAT_MS = 10_000;
const AUTO_SUBMIT_RETRY_MS = 10_000;
// After this many failed sends, or this long, the submission is saved and the candidate let out.
const AUTO_SUBMIT_ATTEMPTS = 3;
const AUTO_SUBMIT_GIVE_UP_MS = 120_000;
const START_RETRY_DELAY_MS = 3000;
const DRAFT_SAVE_MS = 2000;
const SETTLE_POLL_MS = 100;
// A problem reported within this long is shown as still there; checks run every 5 s.
const STILL_DETECTED_MS = 8000;
const PRESENCE_POLL_MS = 2000;

type ControllerOptions = {
  api: InterviewApi;
  limits: InterviewLimits;
  durationMs: number;
  // A practice run leaves nothing to send at the next sign-in.
  practice: boolean;
  getRoleChoice: () => RoleChoice | null;
  isReachable: () => Promise<boolean>;
  // The server's heartbeat; until it exists, the probe above counts disconnects.
  heartbeat: (
    ids: InterviewIds,
    beat: Heartbeat,
  ) => Promise<{ remainingMs: number | null } | typeof UNSUPPORTED>;
  modeOf: (code: ViolationCode) => RuleMode | undefined;
  onVisionToken: (token: string | null) => void;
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

const isRefused = (error: unknown): boolean => {
  const status = isAxiosError(error) ? error.response?.status : undefined;
  return status !== undefined && status >= 400 && status < 500;
};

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
  let draft: DraftInput | null = null;
  let voice: (VoiceTake & { questionNumber: number }) | null = null;
  // Monotonic, so changing the system clock cannot buy more time. Paused while the server
  // works on an answer, so a slow server does not cost the candidate.
  let usedMs = 0;
  let runningSince: number | null = null;
  let suspendedAt: { wall: number; mono: number } | null = null;
  let clock: NodeJS.Timeout | null = null;
  let network: NodeJS.Timeout | null = null;
  let retry: NodeJS.Timeout | null = null;
  let draftTimer: NodeJS.Timeout | null = null;
  let presence: NodeJS.Timeout | null = null;
  const seenAt = new Map<ViolationCode, number>();
  const heldLoggedAt = new Map<ViolationCode, number>();
  let shownStill: boolean | null = null;
  let cancelled = false;
  const misses = createMissCounter();
  let heartbeatSupported = true;
  let lastBeatAt = -Infinity;
  // What ended or last counted against the interview, for the server's record.
  let lastCounted: { code: ViolationCode; apps: string[] } | null = null;
  const countedCodes = new Set<ViolationCode>();
  // Repeated with a retried start, so the server opens one interview, not two.
  const startKey = randomUUID();
  let submitFailures = 0;
  let firstFailureAt: number | null = null;
  // Saving and clearing the pending submission run in order, never interleaved.
  let storage: Promise<void> = Promise.resolve();

  const elapsedMs = (): number =>
    usedMs + (runningSince === null ? 0 : performance.now() - runningSince);

  const remainingMs = (): number => Math.max(0, Math.round(durationMs - elapsedMs()));

  const draftText = (): string =>
    draft && draft.questionNumber === state.questionNumber ? draft.text : "";

  const stillDetected = (code: ViolationCode): boolean =>
    Date.now() - (seenAt.get(code) ?? -Infinity) < STILL_DETECTED_MS;

  const warningView = (): InterviewView["warning"] =>
    state.warning?.kind === "strike"
      ? { ...state.warning, stillDetected: stillDetected(state.warning.code) }
      : state.warning;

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
    warning: warningView(),
    reason: state.reason,
    endReason: state.endReason,
    scorecard: state.scorecard,
    startFailure: state.startFailure,
    draft: draftText(),
    practice: options.practice,
  });

  const store = (task: () => Promise<void>) => {
    storage = storage.then(task).catch((error: unknown) => {
      logger.warn("pending submission storage failed", error);
    });
  };

  // Written while live too, so a killed app still sends the draft at the next sign-in.
  const savePending = (reason: TerminationReason) => {
    const user = getSession().user;
    if (!ids || !user || options.practice) return;
    const entry = { userId: user.id, ...ids, reason, draft: draftText() };
    store(() => savePendingSubmission(entry));
  };

  const runClock = () => {
    if (runningSince !== null) return;
    runningSince = performance.now();
    clock = setTimeout(() => dispatch({ type: "timeUp" }), remainingMs());
  };

  const pauseClock = () => {
    if (runningSince === null) return;
    usedMs += performance.now() - runningSince;
    runningSince = null;
    if (clock) clearTimeout(clock);
    clock = null;
  };

  const stopTimers = () => {
    pauseClock();
    for (const timer of [network, retry, draftTimer, presence]) if (timer) clearTimeout(timer);
    network = retry = draftTimer = presence = null;
  };

  // Charges time the server says has already gone; it never gives any back.
  const correctDeadline = (serverRemainingMs: number | null) => {
    if (serverRemainingMs === null) return;
    const extra = deadlineCorrectionMs(remainingMs(), serverRemainingMs);
    if (extra === 0) return;
    record({ type: "interview.deadlineCorrected", extraMs: extra });
    const running = runningSince !== null;
    pauseClock();
    usedMs += extra;
    if (running) runClock();
  };

  // A heartbeat when the server has one, else a probe. Either way, two misses in a row
  // count one disconnect.
  const checkIn = async (): Promise<boolean | null> => {
    if (heartbeatSupported && ids) {
      if (Date.now() - lastBeatAt < HEARTBEAT_MS) return null;
      lastBeatAt = Date.now();
      const beat = {
        strikes: state.strikes,
        remainingMs: remainingMs(),
        questionNumber: state.questionNumber,
        codes: [...countedCodes],
      };
      try {
        const reply = await options.heartbeat(ids, beat);
        if (reply !== UNSUPPORTED) {
          correctDeadline(reply.remainingMs);
          return true;
        }
        heartbeatSupported = false;
      } catch {
        return false;
      }
    }
    return options.isReachable().catch(() => false);
  };

  const probeNetwork = async () => {
    const reached = await checkIn();
    if (reached === null) return;
    const change = misses.observe(reached);
    if (change === "disconnected") dispatch({ type: "disconnected" });
    if (change === "reconnected" && state.phase === "autoSubmitFailed")
      dispatch({ type: "autoSubmitRetried" });
  };

  const startNetworkProbe = () => {
    let probing = false;
    network = setInterval(() => {
      if (probing) return;
      probing = true;
      void probeNetwork().finally(() => {
        probing = false;
      });
    }, NETWORK_PROBE_MS);
  };

  // A recorded voice answer the candidate had not sent yet still counts.
  const sendUnsentVoice = async () => {
    const take = voice;
    voice = null;
    if (!ids || !take || take.questionNumber !== state.questionNumber) return;
    try {
      await api.answer(
        ids,
        { kind: "audio", audio: take.audio, mimeType: take.mimeType },
        take.questionNumber,
      );
      record({ type: "interview.voiceSentOnSubmit" });
    } catch (error) {
      logger.warn("unsent voice answer failed", error);
    }
  };

  const sendAutoSubmit = async () => {
    if (!ids || !state.reason) return;
    await sendUnsentVoice();
    try {
      const result = await api.autoSubmit(ids, state.reason, draftText(), lastCounted);
      store(clearPendingSubmission);
      dispatch({
        type: "autoSubmitted",
        scorecard: result.scorecard,
        serverTerminated: result.terminated,
      });
    } catch (error) {
      logger.warn("auto-submit failed", error);
      submitFailures += 1;
      firstFailureAt ??= Date.now();
      const giveUp =
        isRefused(error) ||
        submitFailures >= AUTO_SUBMIT_ATTEMPTS ||
        Date.now() - firstFailureAt >= AUTO_SUBMIT_GIVE_UP_MS;
      dispatch({ type: giveUp ? "autoSubmitDeferred" : "autoSubmitFailed" });
    }
  };

  const onEnter = (previous: InterviewState) => {
    if (previous.phase === state.phase) return;
    record({ type: "interview.phase", phase: state.phase, reason: state.reason });
    switch (state.phase) {
      case "active":
        runClock();
        if (previous.phase === "starting") {
          startNetworkProbe();
          // Pushes the warning again when its problem goes away or comes back.
          presence = setInterval(() => {
            const warning = state.warning;
            if (warning?.kind !== "strike") return;
            const still = stillDetected(warning.code);
            if (still === shownStill) return;
            shownStill = still;
            options.onChange(view());
          }, PRESENCE_POLL_MS);
          advanceTo("interviewing");
          options.onLiveChange(true);
          savePending("system_shutdown");
        }
        return;
      case "answering":
        pauseClock();
        return;
      case "autoSubmitting":
        pauseClock();
        if (previous.phase !== "autoSubmitFailed") {
          advanceTo("submitting");
          options.onLiveChange(false);
          if (state.reason) savePending(state.reason);
        }
        void sendAutoSubmit();
        return;
      case "autoSubmitFailed":
        retry = setTimeout(() => dispatch({ type: "autoSubmitRetried" }), AUTO_SUBMIT_RETRY_MS);
        return;
      case "ended":
        stopTimers();
        if (state.endReason !== "pending") store(clearPendingSubmission);
        else record({ type: "interview.submissionSaved", failures: submitFailures });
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
    if (event.type === "answerAccepted") {
      draft = null;
      voice = null;
    }
    onEnter(previous);
    options.onChange(view());
  }

  const requestStart = async () => {
    try {
      return await api.start(options.getRoleChoice(), startKey);
    } catch (error) {
      if (!isRetryable(startFailureOf(error))) throw error;
      await new Promise((resolve) => setTimeout(resolve, START_RETRY_DELAY_MS));
      return api.start(options.getRoleChoice(), startKey);
    }
  };

  // The server took the answer but sent no next question: nothing can be shown, and it is
  // not the candidate's fault.
  const endIfNoQuestion = () => {
    if (!isLive(state.phase) || state.question) return;
    record({ type: "interview.questionMissing", questionNumber: state.questionNumber });
    dispatch({ type: "terminate", reason: "question_unavailable" });
  };

  // A source saw the problem again, whether or not it counts.
  const noteSeen = (code: ViolationCode) => {
    seenAt.set(code, Date.now());
  };

  const report = (code: ViolationCode, apps: string[]): ViolationDecision | null => {
    if (!isLive(state.phase)) return null;
    const now = Date.now();
    noteSeen(code);
    const admitted = admitViolation(ledger, code, now, options.modeOf(code));
    ledger = admitted.ledger;
    if (admitted.decision === "strike" || admitted.decision === "terminate") {
      lastCounted = { code, apps };
      countedCodes.add(code);
    }
    // A held-back report repeats every few seconds; one line per window is enough.
    const held = admitted.decision === "cooldown";
    if (!held || now - (heldLoggedAt.get(code) ?? -Infinity) >= VIOLATION_COOLDOWN_MS) {
      if (held) heldLoggedAt.set(code, now);
      record({ type: "interview.violation", code, decision: admitted.decision, apps });
    }
    if (admitted.decision === "terminate")
      dispatch({ type: "terminate", reason: "electron_security" });
    if (admitted.decision === "strike") {
      shownStill = true;
      dispatch({ type: "strike", code, apps });
    }
    return admitted.decision;
  };

  return {
    view,

    begin: async (): Promise<void> => {
      if (state.phase !== "ready" && state.phase !== "startFailed") return;
      cancelled = false;
      dispatch({ type: "startRequested" });
      try {
        const started = await requestStart();
        // The candidate left while the questions were being prepared. The server may have
        // counted it; a reviewer can see that here.
        if (cancelled) {
          record({ type: "interview.startCancelledLate", sessionId: started.sessionId });
          return;
        }
        ids = { interviewId: started.interviewId, sessionId: started.sessionId };
        options.onVisionToken(started.visionToken);
        record({ type: "interview.started", sessionId: started.sessionId });
        dispatch({
          type: "started",
          question: started.question,
          questionNumber: started.questionNumber,
          total: started.total,
        });
        correctDeadline(started.remainingMs);
        endIfNoQuestion();
      } catch (error) {
        logger.warn("interview start failed", error);
        if (!cancelled) dispatch({ type: "startFailed", failure: startFailureOf(error) });
      }
    },

    cancelStart: (): void => {
      if (state.phase !== "starting") return;
      cancelled = true;
      record({ type: "interview.startCancelled" });
    },

    // Throws when the server did not take the answer, so the page can offer a retry.
    answer: async (input: AnswerInput): Promise<void> => {
      if (!ids || state.phase !== "active") return;
      dispatch({ type: "answerSent" });
      if (input.kind === "text" && input.typing) {
        record({ type: "answer.typing", question: state.questionNumber, ...input.typing });
      }
      try {
        const reply = await api.answer(ids, input, state.questionNumber);
        dispatch({
          type: "answerAccepted",
          next: reply.next,
          questionNumber: reply.questionNumber ?? state.questionNumber + 1,
          completed: reply.completed,
          scorecard: reply.scorecard,
        });
        endIfNoQuestion();
      } catch (error) {
        dispatch({ type: "answerRejected" });
        throw error;
      }
    },

    saveDraft: (input: DraftInput): void => {
      if (!isLive(state.phase) || input.questionNumber !== state.questionNumber) return;
      draft = input;
      draftTimer ??= setTimeout(() => {
        draftTimer = null;
        if (isLive(state.phase)) savePending("system_shutdown");
      }, DRAFT_SAVE_MS);
    },

    saveVoice: ({ questionNumber, take }: VoiceDraftInput): void => {
      if (!isLive(state.phase) || questionNumber !== state.questionNumber) return;
      voice = take ? { ...take, questionNumber } : null;
    },

    report,

    noteSeen,

    // Sleep or a locked screen is a strike. Whether the clock moved while the machine slept
    // differs by platform, so the wall-clock gap is charged on resume.
    suspend: (): void => {
      if (!isLive(state.phase)) return;
      suspendedAt ??= { wall: Date.now(), mono: performance.now() };
      report("system_suspend", []);
    },

    resume: (): void => {
      const since = suspendedAt;
      suspendedAt = null;
      if (!since || runningSince === null) return;
      const missed = Date.now() - since.wall - (performance.now() - since.mono);
      record({ type: "interview.resumed", missedMs: Math.round(missed) });
      if (missed <= 1000) return;
      pauseClock();
      usedMs += missed;
      runClock();
    },

    flagIdentity: (count: number, of: number): void =>
      dispatch({ type: "identityFlagged", count, of }),

    dismissWarning: (): void => dispatch({ type: "warningDismissed" }),

    retrySubmit: (): void => dispatch({ type: "autoSubmitRetried" }),

    exit: (): void => dispatch({ type: "terminate", reason: "candidate_exit" }),

    // Leaves the submission saved for the next sign-in and lets the candidate out.
    deferSubmit: (): void => dispatch({ type: "autoSubmitDeferred" }),

    sessionId: (): string | null => ids?.sessionId ?? null,

    interviewId: (): string | null => ids?.interviewId ?? null,

    endFor: (reason: TerminationReason): void => dispatch({ type: "terminate", reason }),

    // Whether the backend answered its last probe.
    isOnline: (): boolean => misses.isOnline(),

    // Waits up to `limitMs` for a submission in flight, then for the saved copy to be written.
    settle: async (limitMs: number): Promise<void> => {
      const until = Date.now() + limitMs;
      while (state.phase === "autoSubmitting" && Date.now() < until) {
        await new Promise((resolve) => setTimeout(resolve, SETTLE_POLL_MS));
      }
      await storage;
    },

    dispose: (): void => stopTimers(),
  };
};

export type InterviewController = ReturnType<typeof createInterviewController>;
