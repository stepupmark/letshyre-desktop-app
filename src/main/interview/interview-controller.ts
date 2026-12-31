import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import { isAxiosError } from "axios";
import type { AnswerInput, DraftInput, VoiceDraftInput } from "@shared/interview/interview.schema";
import {
  initialInterview,
  isLive,
  reduceInterview,
  type InterviewEvent,
  type InterviewLimits,
  type ConnectionView,
  type InterviewState,
  type InterviewView,
  type OutageCause,
  type StartFailure,
} from "@shared/interview/interview-machine";
import {
  admitViolation,
  emptyLedger,
  VIOLATION_COOLDOWN_MS,
  type AppState,
  type RuleMode,
  type ViolationCode,
  type ViolationDecision,
  type ViolationLedger,
} from "@shared/interview/violation-policy";
import type { TerminationReason } from "@shared/interview/termination";
import type { InternetLevel } from "@shared/wifi/wifi.schema";
import type { RoleChoice } from "@shared/setup/setup.schema";
import { expectedUploadMs, type InterviewApi, type InterviewIds } from "@main/api/interview.api";
import { httpStatus, isNoReply, isPermanentRefusal, retryAfterMs } from "@main/api/api-error";
import { IpcError } from "@shared/ipc/result";
import { record } from "@main/journal/event-journal";
import { logger } from "@main/platform/logger";
import { dispatchSession, getSession } from "@main/session/session-store";
import { UNSUPPORTED, type Heartbeat } from "@main/api/contract.api";
import { createAnswerOutbox, recordSubmittedTake } from "./answer-outbox";
import { createMissCounter, deadlineCorrectionMs } from "./check-in";
import { createInterviewClock } from "./interview-clock";
import { BACK_MS, createCauseWatch, createPauseBudget } from "./outage";
import { createExcuses } from "./excuses";
import { clearPendingSubmission, savePendingSubmission } from "./pending-submission";

const NETWORK_PROBE_MS = 5000;
// While offline, so the question comes back soon after the connection does.
const OFFLINE_PROBE_MS = 2000;
const HEARTBEAT_MS = 10_000;
const AUTO_SUBMIT_RETRY_MS = 10_000;
// After this many failed sends, or this long, the submission is saved and the candidate let out.
const AUTO_SUBMIT_ATTEMPTS = 3;
const AUTO_SUBMIT_GIVE_UP_MS = 120_000;
const START_RETRY_DELAY_MS = 3000;
const MAX_START_WAIT_MS = 10_000;
const DRAFT_SAVE_MS = 2000;
// How long ending the interview waits for an answer already being sent.
const ANSWER_WAIT_MS = 15_000;
const SHUTDOWN_ANSWER_WAIT_MS = 2000;
// And how long it waits for the page to hand over a take it was still recording.
const LAST_TAKE_WAIT_MS = 3000;
// The server grades an answer before replying, so this much sending per question is free.
// Past it the clock runs, or a blocked connection would buy time to think.
const FREE_SEND_MS = 30_000;
const SIGN_IN_PAUSE_MS = 3 * 60_000;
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
  isOwnerActive?: () => boolean;
  getRoleChoice: () => RoleChoice | null;
  isReachable: () => Promise<boolean>;
  internet: () => Promise<InternetLevel>;
  // The server's heartbeat; until it exists, the probe above counts disconnects.
  heartbeat: (
    ids: InterviewIds,
    beat: Heartbeat,
  ) => Promise<{ remainingMs: number | null } | typeof UNSUPPORTED>;
  modeOf: (code: ViolationCode) => RuleMode | undefined;
  // The server ended the sign-in, so nothing can be sent until the candidate signs in again.
  needsSignIn: () => boolean;
  onVisionToken: (token: string | null) => void;
  onChange: (view: InterviewView) => void;
  onSent: (questionNumber: number, fraction: number) => void;
  // Live from the first question until the interview is submitted.
  onLiveChange: (live: boolean) => void;
  onOutage?: (offline: boolean) => void;
  // How far into the recording it is now, so a reviewer can find a strike in the video.
  videoMs?: () => number | null;
  // The server took the submission after the candidate was already let out.
  onLateSubmit: () => void;
};

type Absence = "sleep" | "lock";

const startFailureOf = (error: unknown): StartFailure => {
  if (!isAxiosError(error)) return "unavailable";
  if (!error.response) return "network";
  const { status } = error.response;
  return status >= 500 || status === 429 ? "server" : "unavailable";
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
  const userId = getSession().user?.id;
  const isOwnerActive = options.isOwnerActive ?? (() => true);
  let state: InterviewState = initialInterview;
  let ledger: ViolationLedger = emptyLedger;
  let ids: InterviewIds | null = null;
  const outbox = createAnswerOutbox(api);
  const clock = createInterviewClock(durationMs, () => dispatch({ type: "timeUp" }));
  const { remainingMs } = clock;
  let suspendedAt: { wall: number; mono: number } | null = null;
  const absence = new Set<Absence>();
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
  let submitRetryDelay = AUTO_SUBMIT_RETRY_MS;
  let serverRetryAt = 0;
  let submissionRefused = false;
  let pendingOnDisk: boolean | null = null;
  // Saving and clearing the pending submission run in order, never interleaved.
  let storage: Promise<void> = Promise.resolve();
  let submission: Promise<void> | null = null;
  let lastTake: PromiseWithResolvers<void> | null = null;
  let signInNeeded = false;
  // `since` is null while nothing is being sent or the connection is down.
  let sending: { question: number; usedMs: number; limitMs: number; since: number | null } = {
    question: 0,
    usedMs: 0,
    limitMs: 0,
    since: null,
  };
  const pauses = createPauseBudget();
  const excuses = createExcuses();
  let causeOf = createCauseWatch();
  let link: "online" | "back" | { offline: OutageCause } = "online";
  let backTimer: NodeJS.Timeout | null = null;

  const draftText = (): string => outbox.text(state.questionNumber);

  const stillDetected = (code: ViolationCode): boolean =>
    performance.now() - (seenAt.get(code) ?? -Infinity) < STILL_DETECTED_MS;

  const warningView = (): InterviewView["warning"] =>
    state.warning?.kind === "strike"
      ? { ...state.warning, stillDetected: stillDetected(state.warning.code) }
      : state.warning;

  const connectionView = (): ConnectionView => {
    if (typeof link === "string") return { state: link };
    const { offline: cause } = link;
    return { state: "offline", cause, pauseLeftMs: clock.isRunning() ? 0 : pauses.leftMs(cause) };
  };

  const view = (): InterviewView => ({
    phase: state.phase,
    question: state.question,
    questionNumber: state.questionNumber,
    totalQuestions: state.totalQuestions,
    remainingMs: remainingMs(),
    clockRunning: clock.isRunning(),
    signInNeeded,
    strikes: state.strikes,
    maxStrikes: limits.strikes,
    disconnects: state.disconnects,
    connection: connectionView(),
    warning: warningView(),
    reason: state.reason,
    endReason: state.endReason,
    scorecard: state.scorecard,
    startFailure: state.startFailure,
    draft: draftText(),
    practice: options.practice,
    pendingOnDisk,
    submissionRefused,
    canRetrySubmission: Date.now() >= serverRetryAt,
  });

  const store = (task: () => Promise<void>) => {
    storage = storage.then(task).catch((error: unknown) => {
      logger.warn("pending submission storage failed", error);
    });
  };

  // Written while live too, so a killed app still sends the draft at the next sign-in.
  const savePending = (reason: TerminationReason) => {
    if (!ids || !userId || options.practice) return;
    const take = outbox.take(state.questionNumber);
    const entry = {
      userId,
      ...ids,
      reason,
      draft: draftText(),
      ...(take && {
        voice: {
          audio: Buffer.from(take.audio).toString("base64"),
          mimeType: take.mimeType,
          questionNumber: take.questionNumber,
        },
      }),
      ...(lastCounted && { violation: lastCounted }),
      ...(serverRetryAt > Date.now() && { retryAfter: serverRetryAt }),
    };
    pendingOnDisk = null;
    store(async () => {
      pendingOnDisk = await savePendingSubmission(entry);
      if (state.endReason === "pending") options.onChange(view());
    });
  };

  const clearPending = () => {
    const sessionId = ids?.sessionId;
    if (sessionId && userId)
      store(async () => {
        await clearPendingSubmission(userId, sessionId);
      });
  };

  const stopTimers = () => {
    clock.pause();
    for (const timer of [network, retry, draftTimer, presence, backTimer])
      if (timer) clearTimeout(timer);
    network = retry = draftTimer = presence = backTimer = null;
  };

  const correctDeadline = (serverRemainingMs: number | null) => {
    if (serverRemainingMs === null) return;
    const extra = deadlineCorrectionMs(remainingMs(), serverRemainingMs);
    if (extra === 0) return;
    record({ type: "interview.deadlineCorrected", extraMs: extra });
    clock.charge(extra);
  };

  // A heartbeat when the server has one, else a probe. Either way, two misses in a row
  // count one disconnect.
  const checkIn = async (): Promise<boolean | null> => {
    // One failed heartbeat is checked with the quicker probe.
    if (heartbeatSupported && ids && misses.isOnline()) {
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
      } catch (error) {
        // An error reply is the server's trouble, not the candidate's connection.
        if (!isNoReply(error)) return true;
      }
    }
    return options.isReachable().catch(() => false);
  };

  const tell = () => options.onChange(view());

  // The one place that decides whether the clock runs while the interview is live.
  const applyClock = () => {
    pauses.stop();
    if (typeof link === "object") {
      const { offline: cause } = link;
      const left = pauses.leftMs(cause);
      if (left === 0) {
        clock.run();
        return;
      }
      pauses.start(cause);
      clock.pauseFor(left, () => {
        pauses.stop();
        record({ type: "interview.pauseUsedUp", cause });
        tell();
      });
    } else if (link === "back") {
      if (!clock.isRunning()) clock.pauseFor(BACK_MS, tell);
    } else if (state.phase === "answering") holdForSend();
    else if (signInNeeded) clock.pauseFor(SIGN_IN_PAUSE_MS, tell);
    else clock.run();
  };

  const stopSending = () => {
    if (sending.since === null) return;
    sending = {
      ...sending,
      usedMs: sending.usedMs + performance.now() - sending.since,
      since: null,
    };
  };

  const noteOffline = async () => {
    const cause = causeOf(await options.internet().catch(() => "unknown" as const));
    if (!isLive(state.phase) || !misses.isDown()) return;
    const known = typeof link === "object" ? link.offline : null;
    if (known === cause) return;
    if (backTimer) clearTimeout(backTimer);
    backTimer = null;
    link = { offline: cause };
    record({ type: "interview.outage", cause });
    stopSending();
    applyClock();
    if (known === null) options.onOutage?.(true);
    tell();
  };

  const noteBack = () => {
    causeOf = createCauseWatch();
    if (typeof link === "string") return;
    link = "back";
    options.onOutage?.(false);
    if (!isLive(state.phase)) return;
    applyClock();
    tell();
    backTimer = setTimeout(() => {
      backTimer = null;
      link = "online";
      if (!isLive(state.phase)) return;
      if (state.phase === "answering") sending = { ...sending, since: performance.now() };
      applyClock();
      tell();
    }, BACK_MS);
  };

  const probeNetwork = async () => {
    const reached = await checkIn();
    if (reached === null) return;
    const change = misses.observe(reached);
    if (change?.type === "disconnected" && change.counts) dispatch({ type: "disconnected" });
    if (!reached && misses.isDown()) await noteOffline();
    if (change?.type !== "reconnected") return;
    record({ type: "interview.offline", offlineMs: change.offlineMs });
    noteBack();
    if (state.phase === "autoSubmitFailed") dispatch({ type: "autoSubmitRetried" });
  };

  const startNetworkProbe = () => {
    const wait = misses.isDown() ? OFFLINE_PROBE_MS : NETWORK_PROBE_MS;
    network = setTimeout(() => {
      void probeNetwork().finally(() => {
        if (network) startNetworkProbe();
      });
    }, wait);
  };

  // The page closes the question when the interview ends, and hands over what it was recording.
  const waitForLastTake = async (waitMs: number) => {
    if (!lastTake) return;
    const timer = setTimeout(lastTake.resolve, waitMs);
    await lastTake.promise;
    clearTimeout(timer);
    lastTake = null;
  };

  const sendAutoSubmit = async () => {
    if (!ids || !state.reason || !isOwnerActive()) return;
    try {
      const wait = state.reason === "system_shutdown" ? SHUTDOWN_ANSWER_WAIT_MS : ANSWER_WAIT_MS;
      const [completed] = await Promise.all([
        outbox.settle(wait),
        waitForLastTake(Math.min(wait, LAST_TAKE_WAIT_MS)),
      ]);
      if (!completed) savePending(state.reason);
      if (!isOwnerActive()) return;
      const unsent = outbox.take(state.questionNumber) ?? draftText();
      const result = completed
        ? { scorecard: completed.scorecard, terminated: false }
        : await api.autoSubmit(ids, state.reason, unsent, lastCounted, submitFailures > 0);
      if (!completed) recordSubmittedTake(unsent, result, state.questionNumber);
      dispatch({
        type: "autoSubmitted",
        scorecard: result.scorecard,
        serverTerminated: result.terminated,
      });
      if (state.endReason === "pending") {
        record({ type: "interview.submittedLate" });
        clearPending();
        options.onLateSubmit();
      }
    } catch (error) {
      logger.warn("auto-submit failed", error);
      submitFailures += 1;
      firstFailureAt ??= Date.now();
      const serverDelay = retryAfterMs(error);
      serverRetryAt = Date.now() + serverDelay;
      submitRetryDelay = Math.max(AUTO_SUBMIT_RETRY_MS, serverDelay);
      submissionRefused = isPermanentRefusal(error);
      if (serverDelay > 0 && state.reason) savePending(state.reason);
      const giveUp =
        submissionRefused ||
        submitFailures >= AUTO_SUBMIT_ATTEMPTS ||
        Date.now() - firstFailureAt + submitRetryDelay >= AUTO_SUBMIT_GIVE_UP_MS;
      dispatch({ type: giveUp ? "autoSubmitDeferred" : "autoSubmitFailed" });
    }
  };

  function holdForSend() {
    const { question, usedMs, limitMs, since } = sending;
    const left = limitMs - usedMs - (since === null ? 0 : performance.now() - since);
    if (left <= 0) {
      clock.run();
      return;
    }
    clock.pauseFor(left, () => {
      record({ type: "interview.longSend", question });
      tell();
    });
  }

  const onEnter = (previous: InterviewState) => {
    if (previous.phase === state.phase) return;
    record({ type: "interview.phase", phase: state.phase, reason: state.reason });
    switch (state.phase) {
      case "active":
        applyClock();
        if (previous.phase === "starting") {
          if (!options.practice) startNetworkProbe();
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
      case "autoSubmitting":
        clock.pause();
        if (previous.phase !== "autoSubmitFailed") {
          advanceTo("submitting");
          options.onLiveChange(false);
          if (state.reason) savePending(state.reason);
          // A crashed page has nothing left to hand over, and practice keeps no takes.
          if (
            state.question?.kind === "voice" &&
            state.reason !== "renderer_crash" &&
            !options.practice
          )
            lastTake = Promise.withResolvers();
        }
        submission = sendAutoSubmit();
        return;
      case "autoSubmitFailed":
        retry = setTimeout(() => dispatch({ type: "autoSubmitRetried" }), submitRetryDelay);
        return;
      case "ended":
        stopTimers();
        if (state.endReason !== "pending") clearPending();
        else record({ type: "interview.submissionDeferred", failures: submitFailures });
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
    if (event.type === "answerAccepted" && isLive(state.phase)) savePending("system_shutdown");
    onEnter(previous);
    options.onChange(view());
  }

  const requestStart = async () => {
    try {
      return await api.start(options.getRoleChoice(), startKey);
    } catch (error) {
      if (cancelled || !isOwnerActive() || !isRetryable(startFailureOf(error))) throw error;
      const asked = Math.min(retryAfterMs(error), MAX_START_WAIT_MS);
      const wait = Math.max(asked, START_RETRY_DELAY_MS);
      await new Promise((resolve) => setTimeout(resolve, wait));
      if (cancelled || !isOwnerActive()) throw new IpcError("WRONG_STATE");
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

  const noteSeen = (code: ViolationCode) => {
    seenAt.set(code, performance.now());
  };

  // The Close button worked, so the warning says so without waiting for the next scan.
  const appsCleared = () => {
    const warning = state.warning;
    if (warning?.kind !== "strike" || !warning.app) return;
    seenAt.delete(warning.code);
    shownStill = false;
    options.onChange(view());
  };

  const report = (
    code: ViolationCode,
    apps: string[],
    app: AppState | null = null,
  ): ViolationDecision | null => {
    if (!isLive(state.phase)) return null;
    const now = performance.now();
    if (app === "reopened") seenAt.delete(code);
    else noteSeen(code);
    const mode = excuses.covers(code) ? "flag" : options.modeOf(code);
    const admitted = admitViolation(ledger, code, now, mode);
    ledger = admitted.ledger;
    if (admitted.decision === "strike" || admitted.decision === "terminate") {
      lastCounted = { code, apps };
      countedCodes.add(code);
    }
    // A held-back report repeats every few seconds; one line per window is enough.
    const held = admitted.decision === "cooldown" || admitted.decision === "flag";
    if (!held || now - (heldLoggedAt.get(code) ?? -Infinity) >= VIOLATION_COOLDOWN_MS) {
      if (held) heldLoggedAt.set(code, now);
      record({
        type: "interview.violation",
        code,
        decision: admitted.decision,
        apps,
        app,
        videoMs: options.videoMs?.() ?? null,
      });
    }
    if (admitted.decision === "terminate")
      dispatch({ type: "terminate", reason: "electron_security" });
    if (admitted.decision === "strike") {
      shownStill = stillDetected(code);
      dispatch({ type: "strike", code, apps, app });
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
        if (cancelled || !isOwnerActive()) {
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
        if (!cancelled && isOwnerActive())
          dispatch({ type: "startFailed", failure: startFailureOf(error) });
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
      if (input.kind === "skip" && state.question?.kind !== "voice")
        throw new IpcError("WRONG_STATE");
      const question = state.questionNumber;
      sending = {
        question,
        usedMs: sending.question === question ? sending.usedMs : 0,
        limitMs: FREE_SEND_MS + expectedUploadMs(input),
        since: link === "online" ? performance.now() : null,
      };
      if (link === "online") holdForSend();
      dispatch({ type: "answerSent" });
      if (input.kind === "text" && input.typing) {
        record({ type: "answer.typing", question: state.questionNumber, ...input.typing });
      }
      if (input.kind === "audio" && input.quiet) {
        record({ type: "answer.quietVoice", question: state.questionNumber });
      }
      if (input.kind === "skip") {
        record({ type: "answer.skipped", question: state.questionNumber });
      }
      const sentAt = performance.now();
      try {
        const reply = await outbox.send(ids, input, question, (fraction) =>
          options.onSent(question, fraction),
        );
        const ms = Math.round(performance.now() - sentAt);
        record({ type: "interview.answerReplied", question, kind: input.kind, ms });
        logger.info(`answer ${question} (${input.kind}) replied in ${ms} ms`);
        dispatch({
          type: "answerAccepted",
          next: reply.next,
          questionNumber: reply.questionNumber ?? state.questionNumber + 1,
          completed: reply.completed,
          scorecard: reply.scorecard,
        });
        endIfNoQuestion();
      } catch (error) {
        stopSending();
        if (view().phase === "answering" && httpStatus(error) === 401 && options.needsSignIn()) {
          signInNeeded = true;
          record({ type: "interview.signInNeeded", question: state.questionNumber });
        }
        dispatch({ type: "answerRejected" });
        throw error;
      }
    },

    signedIn: (): void => {
      if (!signInNeeded) return;
      signInNeeded = false;
      if (state.phase === "active") applyClock();
      tell();
    },

    saveDraft: (input: DraftInput): void => {
      if (!isLive(state.phase) || input.questionNumber !== state.questionNumber) return;
      outbox.saveDraft(input);
      draftTimer ??= setTimeout(() => {
        draftTimer = null;
        if (isLive(state.phase)) savePending("system_shutdown");
      }, DRAFT_SAVE_MS);
    },

    saveVoice: (input: VoiceDraftInput): void => {
      if (!isLive(state.phase) || input.questionNumber !== state.questionNumber) return;
      outbox.saveVoice(input);
      savePending("system_shutdown");
    },

    // From a voice question that closed. A null take means nothing newer than what is held.
    finishVoice: (input: VoiceDraftInput): void => {
      const ending = state.phase === "autoSubmitting" || state.phase === "autoSubmitFailed";
      if (!ending || input.questionNumber !== state.questionNumber) return;
      // Sent again, an accepted take would land on the next question.
      if (input.take && !outbox.isAccepted(input.questionNumber)) {
        outbox.saveVoice(input);
        if (state.reason) savePending(state.reason);
      }
      lastTake?.resolve();
    },

    report,

    noteSeen,

    // Sleep or a locked screen is a strike. Whether the clock moved while the machine slept
    // differs by platform, so the wall-clock gap is charged on resume.
    suspend: (kind: Absence): void => {
      if (!isLive(state.phase)) return;
      absence.add(kind);
      // A locked screen that then sleeps is one absence.
      if (suspendedAt) return;
      suspendedAt = { wall: Date.now(), mono: performance.now() };
      const decision = report("system_suspend", []);
      excuses.left(decision === "strike" || decision === "terminate");
    },

    resume: (kind: Absence): void => {
      // An unlocked computer is awake, but one that woke up may still be locked.
      if (kind === "lock") absence.clear();
      else absence.delete(kind);
      if (absence.size > 0) return;
      const since = suspendedAt;
      suspendedAt = null;
      if (!since || !isLive(state.phase)) return;
      excuses.cameBack();
      const missed = Date.now() - since.wall - (performance.now() - since.mono);
      if (typeof link === "object" && !clock.isRunning()) {
        // Otherwise a sleeping computer would stretch the pause.
        pauses.spend(missed);
        applyClock();
        tell();
      }
      if (!clock.isRunning()) return;
      record({ type: "interview.resumed", missedMs: Math.round(missed) });
      if (missed > 1000) clock.charge(missed);
    },

    flagIdentity: (count: number, of: number): void =>
      dispatch({ type: "identityFlagged", count, of }),

    appsClosed: (apps: string[]): void => dispatch({ type: "appClosed", apps }),
    appsCleared,

    dismissWarning: (): void => dispatch({ type: "warningDismissed" }),

    retrySubmit: (): void => {
      if (Date.now() >= serverRetryAt) dispatch({ type: "autoSubmitRetried" });
    },

    exit: (): void => dispatch({ type: "terminate", reason: "candidate_exit" }),

    deferSubmit: (): void => dispatch({ type: "autoSubmitDeferred" }),

    sessionId: (): string | null => ids?.sessionId ?? null,

    interviewId: (): string | null => ids?.interviewId ?? null,

    endFor: (reason: TerminationReason): void => dispatch({ type: "terminate", reason }),

    isOnline: (): boolean => misses.isOnline(),

    // The reconnect screen is showing, so Wi-Fi may be used.
    isOffline: (): boolean => typeof link === "object" && isLive(state.phase),

    // Waits up to `limitMs` for a submission in flight, then for the saved copy to be written.
    settle: async (limitMs: number): Promise<void> => {
      const until = Date.now() + limitMs;
      while (state.phase === "autoSubmitting" && Date.now() < until) {
        await new Promise((resolve) => setTimeout(resolve, SETTLE_POLL_MS));
      }
      await storage;
    },

    recoveryReady: async (): Promise<void> => {
      await submission;
      await storage;
    },

    dispose: (): void => {
      cancelled = true;
      stopTimers();
    },
  };
};

export type InterviewController = ReturnType<typeof createInterviewController>;
