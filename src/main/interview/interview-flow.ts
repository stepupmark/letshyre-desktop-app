import {
  app,
  clipboard,
  dialog,
  powerMonitor,
  powerSaveBlocker,
  type BrowserWindow,
} from "electron";
import type { ViolationCode } from "@shared/interview/violation-policy";
import type { CameraState } from "@shared/vision/camera-incidents";
import type { InterviewApi } from "@main/api/interview.api";
import type { VisionApi } from "@main/api/vision.api";
import type { ScreenRecorder } from "@main/recording/screen-recorder";
import { UNSUPPORTED, type ContractApi } from "@main/api/contract.api";
import type { EffectiveRules, RulesSource } from "@main/config/rules-source";
import {
  beginInterviewJournal,
  endInterviewJournal,
  record,
  type InterviewScope,
} from "@main/journal/event-journal";
import { logger } from "@main/platform/logger";
import { startLockdownGuard } from "@main/lockdown/lockdown-guard";
import { startRestoreGuard } from "@main/lockdown/restore-guard";
import { watchLockFailures } from "@main/lockdown/failure-watch";
import { isCaptureCard, isSuspiciousStart, isVirtualCamera } from "@shared/sentinel/deep-rules";
import { isVirtualAudio } from "@shared/sentinel/virtual-audio";
import { FRAME_GAP_MS } from "@shared/vision/feed-watch";
import {
  foregroundWithSentinel,
  internetLevel,
  onInputReport,
  onSentinelExit,
  setLockdown,
} from "@main/sentinel/sentinel-client";
import { noteApiCertificate } from "@main/security/network-trust";
import { isThreatPid } from "@main/scanners/scanners";
import { dispatchSession, getSession } from "@main/session/session-store";
import { getReferencePhoto } from "@main/setup/reference-photo";
import { getEvidence } from "@main/setup/setup-evidence";
import { createInterviewWindow } from "@main/windows/interview-window";
import { followTextSize } from "@main/platform/text-size";
import { broadcast, registerWindow, windowsWithRole } from "@main/windows/window-registry";
import { createDeviceGovernor } from "@main/vision/device-governor";
import { createCameraMonitor, createFrameWatchdog, type CameraMonitor } from "./camera-monitor";
import { startDetection } from "./detection-engine";
import { saveEvidence } from "./evidence-store";
import type { ReviewUploads } from "./review-upload";
import { createServerEvents } from "./server-events";
import { createFaceMonitor, type FaceMonitor } from "./face-monitor";
import { createInterviewController, type InterviewController } from "./interview-controller";
import { practiceApi, PRACTICE_DURATION_MS } from "./practice";
import { createWifiAccess, type WifiAccess } from "./wifi-access";

const requestFrame = (delayMs: number) => broadcast("vision.frameRequested", { delayMs });

// Setup goes once the interview covers it, made invisible first so its close animation is
// not seen.
const dropSetup = () => {
  for (const setup of windowsWithRole("setup")) {
    setup.setOpacity(0);
    setup.destroy();
  }
};

// The page shows its own exit dialog; if it has not said so by then, it is broken.
const EXIT_ACK_MS = 2000;
const CLIPBOARD_CLEAR_MS = 5000;
const WATCHDOG_MS = 5000;
const SHUTDOWN_WAIT_MS = 5000;
// IME and on-screen keyboards inject a few keys; more than this in a minute is a program typing.
const INJECTED_LIMIT = 30;
const INJECTED_WINDOW_MS = 60_000;
const HEALTH_MS = 2000;
// Frames come every few seconds; a gap this long shows "camera needed" well before it counts.
const CAMERA_QUIET_MS = FRAME_GAP_MS / 2;

// Fetching a router, a phone for its hotspot or someone who knows the password is what the
// reconnect screen asks for, so none of it counts until the candidate has settled again.
const RECONNECTING: ReadonlySet<ViolationCode> = new Set([
  "no_face",
  "multiple_faces",
  "phone",
  "device",
]);
const SETTLE_AFTER_OUTAGE_MS = 20_000;

type FlowOptions = {
  api: InterviewApi;
  vision: VisionApi;
  recorder: ScreenRecorder;
  isReachable: () => Promise<boolean>;
  contract: ContractApi;
  rules: RulesSource;
  reviews: ReviewUploads;
  needsSignIn: () => boolean;
  candidateIsActive: (userId: string) => () => boolean;
  openSetupWindow: () => void;
};

// Swaps the setup window for the locked interview window and back, and owns everything
// that lives only while the machine is locked.
export const createInterviewFlow = (options: FlowOptions) => {
  const { api, vision, recorder, openSetupWindow } = options;
  let controller: InterviewController | null = null;
  let window: BrowserWindow | null = null;
  let stopGuard: (() => void) | null = null;
  let stopRestoreGuard: (() => void) | null = null;
  let stopFailureWatch: (() => void) | null = null;
  let detection: ReturnType<typeof startDetection> | null = null;
  let faces: FaceMonitor | null = null;
  let camera: CameraMonitor | null = null;
  let liveTimers: NodeJS.Timeout[] = [];
  let liveListeners: (() => void)[] = [];
  let exitAck: NodeJS.Timeout | null = null;
  let blocker: number | null = null;
  let nativeDialog = false;
  const watchdog = createFrameWatchdog(() => {
    if (!practice) controller?.report("camera_lost", []);
  });
  const governor = createDeviceGovernor();
  const events = createServerEvents(options.contract);
  // The rules in force for this interview, fixed when the window locks.
  let rules: EffectiveRules = options.rules.current();
  // Fixed when the window locks too: practice sends nothing anywhere.
  let practice = false;
  let wifi: WifiAccess | null = null;
  let reconnectingUntil = -Infinity;
  const nativeLockdown = app.isPackaged || import.meta.env.MODE !== "e2e";
  let lastFrameAt = 0;
  let health = "";
  let scannerReady = true;
  let scope: InterviewScope | null = null;
  let evidenceWrites = new Set<Promise<void>>();

  const onSuspend = () => controller?.suspend("sleep");
  const onLock = () => controller?.suspend("lock");
  const onResume = () => controller?.resume("sleep");
  const onUnlock = () => controller?.resume("lock");
  const watchPower = (on: boolean) => {
    const method = on ? "on" : "off";
    powerMonitor[method]("suspend", onSuspend);
    powerMonitor[method]("lock-screen", onLock);
    powerMonitor[method]("resume", onResume);
    powerMonitor[method]("unlock-screen", onUnlock);
  };

  // The OS-level lockdown ends with the interview; the window stays locked until the
  // candidate leaves the score page.
  const release = () => {
    detection?.stop();
    detection = null;
    faces?.stop();
    faces = null;
    camera?.stop();
    camera = null;
    for (const timer of liveTimers) clearInterval(timer);
    liveTimers = [];
    for (const off of liveListeners) off();
    liveListeners = [];
    if (practice) return;
    if (nativeLockdown) clipboard.clear();
    void recorder
      .stop()
      .catch((error: unknown) => logger.warn("Recording could not be stopped", error));
    void events.stop();
    if (nativeLockdown) void setLockdown(false);
  };

  // Every way out of the window ends up here: the page's dialog, the native fallback.
  const exit = () => {
    const current = controller;
    if (!current) return;
    const { step } = getSession();
    if (step === "locked") {
      current.cancelStart();
      dispatchSession({ type: "lockReleased" });
    } else if (step === "submitting") current.deferSubmit();
    else if (step === "done") dispatchSession({ type: "restarted" });
    else current.exit();
  };

  // A page that keeps crashing cannot show a way out, so the candidate is let out here.
  const leaveAfterCrashes = async (current: InterviewController) => {
    const sent = !practice && getSession().step !== "locked";
    current.endFor("renderer_crash");
    await current.settle(SHUTDOWN_WAIT_MS);
    if (controller !== current) return;
    if (getSession().step === "submitting") current.deferSubmit();
    exit();
    record({ type: "interview.leftAfterCrashes", sent });
    const [setup] = windowsWithRole("setup");
    if (!setup) return;
    await dialog.showMessageBox(setup, {
      type: "warning",
      title: "The interview page stopped working",
      message: "The interview page stopped working",
      detail: sent
        ? "We closed it and sent the answers you gave. Any that didn’t go through are sent the next time you sign in on this computer."
        : "Nothing was submitted. Restart the app and try again.",
    });
  };

  const showNativeExit = async () => {
    if (!window || window.isDestroyed()) return;
    if (nativeDialog) return;
    record({ type: "interview.nativeExitShown" });
    nativeDialog = true;
    try {
      const { response } = await dialog.showMessageBox(window, {
        type: "warning",
        buttons: ["Stay", "Leave the interview"],
        defaultId: 0,
        cancelId: 0,
        title: "Leave the interview?",
        message: "Leave the interview?",
        detail: "If your interview has started, it is submitted with the answers you gave.",
      });
      if (response === 1) exit();
    } finally {
      nativeDialog = false;
    }
  };

  const onEmergency = () => {
    broadcast("interview.exitRequested", {});
    if (exitAck) clearTimeout(exitAck);
    exitAck = setTimeout(() => {
      exitAck = null;
      void showNativeExit();
    }, EXIT_ACK_MS);
  };

  // Signals from outside the page: a screen reader attaching, keys sent by a program, and the
  // sentinel being stopped again and again.
  const watchSignals = (current: InterviewController) => {
    if (app.isAccessibilitySupportEnabled()) record({ type: "interview.readerAtStart" });
    const onReader = (_event: Electron.Event, enabled: boolean) => {
      if (enabled) current.report("screen_reader", []);
    };
    app.on("accessibility-support-changed", onReader);

    let injected: { at: number; count: number }[] = [];
    const offInput = onInputReport((count, printScreen) => {
      if (printScreen > 0) record({ type: "interview.printScreen", count: printScreen });
      if (count === 0) return;
      const now = Date.now();
      injected = [
        ...injected.filter((entry) => now - entry.at < INJECTED_WINDOW_MS),
        { at: now, count },
      ];
      const total = injected.reduce((sum, entry) => sum + entry.count, 0);
      record({ type: "interview.injectedInput", count, total });
      if (total >= INJECTED_LIMIT) current.report("injected_input", []);
    });

    let exits = 0;
    const offExit = onSentinelExit(() => {
      exits += 1;
      record({ type: "interview.protectionInterrupted", exits });
    });

    liveListeners = [() => app.off("accessibility-support-changed", onReader), offInput, offExit];
  };

  const pushHealth = (current: InterviewController) => {
    const next = {
      online: current.isOnline(),
      camera: Date.now() - lastFrameAt < CAMERA_QUIET_MS,
      recording: practice ? ("on" as const) : recorder.status(),
      sound: practice || recorder.hasSound(),
      scanner: scannerReady,
    };
    const key = JSON.stringify(next);
    if (key === health) return;
    health = key;
    broadcast("interview.health", next);
  };

  // A page that was loaded again knows nothing until it is told once more.
  const pageLoaded = () => {
    health = "";
  };

  const startLive = (current: InterviewController) => {
    const sessionId = current.sessionId();
    const interviewId = current.interviewId();
    const userId = getSession().user?.id;
    scope =
      !practice && sessionId && interviewId && userId ? { sessionId, interviewId, userId } : null;
    if (scope) {
      beginInterviewJournal(scope);
      record({ type: "interview.live", sessionId: scope.sessionId });
    }
    const interviewScope = scope;
    const writes = evidenceWrites;
    scannerReady = true;
    if (!practice)
      detection ??= startDetection({
        report: current.report,
        isFlagged: (code) => rules.modes[code] === "flag",
        isExpected: (name) => wifi?.isLoginPage([name]) ?? false,
        onClosed: current.appsClosed,
        onCleared: current.appsCleared,
        onHealth: (ready) => {
          scannerReady = ready;
          pushHealth(current);
        },
      });
    camera ??= createCameraMonitor({
      api: vision,
      heldMs: rules.rules.heldSeconds * 1000,
      report: practice ? () => null : current.report,
      requestFrame,
      hint: (hint) => broadcast("interview.hint", { hint }),
      apiUp: current.isOnline,
      onFallback: (on) => broadcast("vision.fallback", { on }),
      seen: current.noteSeen,
      evidence: (code, jpeg) => {
        if (!interviewScope || scope !== interviewScope) return;
        const write = saveEvidence(interviewScope, code, jpeg)
          .catch((error: unknown) => logger.warn("Interview evidence could not be saved", error))
          .finally(() => writes.delete(write));
        writes.add(write);
      },
      localOnly: practice,
    });
    watchdog.frame();
    lastFrameAt = Date.now();
    health = "";
    liveTimers = [
      setInterval(() => watchdog.check(), WATCHDOG_MS),
      setInterval(() => pushHealth(current), HEALTH_MS),
    ];
    if (practice) return;
    if (nativeLockdown) liveTimers.push(setInterval(() => clipboard.clear(), CLIPBOARD_CLEAR_MS));
    watchSignals(current);
    if (scope) events.start(scope, options.candidateIsActive(scope.userId));
    noteApiCertificate();
    const { headTurn } = getEvidence();
    if (headTurn !== "done") record({ type: "identity.headTurnSkipped", why: headTurn });
    const recording =
      interviewId && sessionId && userId ? { interviewId, sessionId, userId } : null;
    void recorder.start(recording).catch((error: unknown) => {
      recorder.failed("Recording could not start", false);
      logger.warn("Recording could not start", error);
    });
    if (sessionId) {
      faces ??= createFaceMonitor({
        api: vision,
        sessionId,
        reference: getReferencePhoto(),
        limits: {
          inARow: rules.rules.faceInARow,
          total: rules.rules.faceTotal,
        },
        onMismatchLimit: () => current.endFor("face_mismatch"),
        onCounted: current.flagIdentity,
        requestFrame,
      });
    }
  };

  const enter = () => {
    if (window) return;
    governor.reset();
    rules = options.rules.current();
    practice = getSession().practice;
    if (!practice && nativeLockdown) clipboard.clear();
    const owner = getSession().user?.id;
    const writes = new Set<Promise<void>>();
    evidenceWrites = writes;
    const queueReview = (completed: InterviewScope) =>
      void Promise.all(writes)
        .then(() => options.reviews.enqueue(completed, options.candidateIsActive(completed.userId)))
        .catch((error: unknown) => logger.warn("Interview review could not be queued", error));
    const current = createInterviewController({
      api: practice ? practiceApi : api,
      limits: { strikes: rules.rules.strikes },
      durationMs: practice ? PRACTICE_DURATION_MS : rules.durationMs,
      practice,
      isOwnerActive: owner ? options.candidateIsActive(owner) : () => false,
      getRoleChoice: () => getEvidence().roleChoice,
      isReachable: options.isReachable,
      internet: internetLevel,
      heartbeat: practice ? async () => UNSUPPORTED : options.contract.heartbeat,
      modeOf: (code) => {
        if (
          code === "screen_reader" ||
          (code === "injected_input" && app.isAccessibilitySupportEnabled())
        )
          return "flag";
        if (RECONNECTING.has(code) && performance.now() < reconnectingUntil) return "flag";
        if (code === "focus_lost" && wifi?.expectsLoginPage()) return "flag";
        return rules.modes[code];
      },
      needsSignIn: options.needsSignIn,
      onVisionToken: vision.setToken,
      videoMs: recorder.videoMs,
      onChange: (view) => {
        if (controller !== current) return;
        broadcast("interview.changed", view);
        const completedScope = scope;
        if (view.phase === "ended" && completedScope) {
          scope = null;
          endInterviewJournal();
          if (view.endReason !== "pending") queueReview(completedScope);
        }
      },
      onSent: (questionNumber, sent) => broadcast("interview.sending", { questionNumber, sent }),
      onLateSubmit: () => {
        const interviewId = current.interviewId();
        const sessionId = current.sessionId();
        if (!practice && owner && interviewId && sessionId)
          queueReview({ interviewId, sessionId, userId: owner });
      },
      onOutage: (offline) => {
        reconnectingUntil = offline ? Infinity : performance.now() + SETTLE_AFTER_OUTAGE_MS;
      },
      onLiveChange: (live) => (live ? startLive(current) : release()),
    });
    controller = current;
    reconnectingUntil = -Infinity;
    wifi = createWifiAccess(current.isOffline);

    const opened = createInterviewWindow(
      () =>
        void leaveAfterCrashes(current).catch((error: unknown) =>
          logger.error("Could not leave after crashes", error),
        ),
      dropSetup,
      practice,
    );
    window = opened;
    registerWindow(opened, "interview");
    followTextSize(opened);
    if (!practice && nativeLockdown) {
      stopGuard = startLockdownGuard(opened, {
        onViolation: (code) => current.report(code, []),
        onBlockedFocus: ({ name, pid }) => {
          const handled =
            detection !== null &&
            ((name !== null && isSuspiciousStart(name)) || (pid !== null && isThreatPid(pid)));
          if (handled) detection?.check();
          return handled;
        },
        onEmergency,
        foregroundOwner: foregroundWithSentinel,
        dialogOpen: () => nativeDialog,
      });
      stopRestoreGuard = startRestoreGuard();
      stopFailureWatch = watchLockFailures(() => {
        record({ type: "interview.failuresPiledUp" });
        onEmergency();
      });
      watchPower(true);
    }
    if (practice || !nativeLockdown) {
      opened.on("close", (event) => {
        event.preventDefault();
        onEmergency();
      });
    }
    blocker = powerSaveBlocker.start("prevent-display-sleep");
    if (!practice) recorder.prepare();
    // Windows only: log-off or shutdown asks the window first.
    opened.on("session-end", () => void shutdown());
    if (!practice && nativeLockdown) {
      void setLockdown(true).then((keysBlocked) => record({ type: "lockdown.on", keysBlocked }));
    }
  };

  const leave = (): Promise<void> => {
    if (!window) return Promise.resolve();
    release();
    if (scope) {
      scope = null;
      endInterviewJournal();
    }
    stopGuard?.();
    stopGuard = null;
    stopRestoreGuard?.();
    stopRestoreGuard = null;
    stopFailureWatch?.();
    stopFailureWatch = null;
    watchPower(false);
    if (blocker !== null) powerSaveBlocker.stop(blocker);
    blocker = null;
    if (exitAck) clearTimeout(exitAck);
    exitAck = null;
    const closingController = controller;
    closingController?.dispose();
    wifi?.stop();
    wifi = null;
    controller = null;
    openSetupWindow();
    const closing = window;
    window = null;
    if (!closing.isDestroyed()) closing.destroy();
    record({ type: "lockdown.off" });
    return closingController?.recoveryReady() ?? Promise.resolve();
  };

  const frame = (jpeg: Uint8Array) => {
    watchdog.frame();
    lastFrameAt = Date.now();
    void faces?.frame(jpeg);
    void camera?.frame(jpeg);
  };

  // The camera and microphone the interview really opened, checked by name like installed ones.
  const mediaOpened = (kind: "camera" | "microphone", label: string) => {
    record({ type: "media.opened", kind, label });
    const current = controller;
    if (!current || practice) return;
    if (kind === "camera" && isVirtualCamera(label)) current.report("virtual_camera", [label]);
    if (kind === "camera" && isCaptureCard(label)) record({ type: "media.captureCard", label });
    if (kind === "microphone" && isVirtualAudio(label)) current.report("virtual_audio", [label]);
  };

  const cameraState = (state: CameraState) => {
    record({ type: "camera.state", state });
    if (practice) return;
    if (state === "frozen") controller?.report("camera_frozen", []);
    if (state === "covered") controller?.report("camera_covered", []);
  };

  const local = (count: number, phone: number | null) => camera?.local(count, phone);

  // Speech heard on the chosen microphone during the interview, for a reviewer.
  const speech = (speechMs: number) =>
    record({ type: "audio.speech", speechMs, question: controller?.view().questionNumber ?? 0 });

  const exitShown = () => {
    if (exitAck) clearTimeout(exitAck);
    exitAck = null;
  };

  // Shutdown, sign-out or quit mid-interview: submit, or at least save, what there is.
  const shutdown = async (): Promise<void> => {
    const current = controller;
    if (!current) return;
    current.endFor("system_shutdown");
    const saved = Promise.allSettled([current.settle(SHUTDOWN_WAIT_MS), recorder.stop()]);
    try {
      await Promise.race([saved, new Promise((resolve) => setTimeout(resolve, SHUTDOWN_WAIT_MS))]);
    } finally {
      if (!practice && nativeLockdown) await setLockdown(false);
    }
  };

  return {
    enter,
    leave,
    exit,
    exitShown,
    pageLoaded,
    frame,
    cameraState,
    local,
    speech,
    mediaOpened,
    shutdown,
    governor,
    controller: () => controller,
    wifi: () => wifi,
    // Closes what cost a strike and is still open. The page names nothing; main knows.
    closeApps: () => detection?.closeApps() ?? Promise.resolve(true),
  };
};

export type InterviewFlow = ReturnType<typeof createInterviewFlow>;
