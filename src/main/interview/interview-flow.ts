import {
  app,
  clipboard,
  dialog,
  powerMonitor,
  powerSaveBlocker,
  type BrowserWindow,
} from "electron";
import type { CameraState } from "@shared/vision/camera-incidents";
import type { InterviewApi } from "@main/api/interview.api";
import type { VisionApi } from "@main/api/vision.api";
import type { ScreenRecorder } from "@main/recording/screen-recorder";
import { UNSUPPORTED, type ContractApi } from "@main/api/contract.api";
import type { EffectiveRules, RulesSource } from "@main/config/rules-source";
import { markJournalUploaded, readJournal } from "@main/journal/event-journal";
import { logger } from "@main/platform/logger";
import { record } from "@main/journal/event-journal";
import { startLockdownGuard } from "@main/lockdown/lockdown-guard";
import { isCaptureCard, isVirtualAudio, isVirtualCamera } from "@shared/sentinel/deep-rules";
import {
  foregroundWithSentinel,
  onInputReport,
  onSentinelExit,
  setLockdown,
} from "@main/sentinel/sentinel-client";
import { dispatchSession, getSession } from "@main/session/session-store";
import { getReferencePhoto } from "@main/setup/reference-photo";
import { getEvidence } from "@main/setup/setup-evidence";
import { createInterviewWindow } from "@main/windows/interview-window";
import { broadcast, registerWindow, windowsWithRole } from "@main/windows/window-registry";
import { createDeviceGovernor } from "@main/vision/device-governor";
import {
  createCameraMonitor,
  createFrameWatchdog,
  FRAME_GAP_MS,
  type CameraMonitor,
} from "./camera-monitor";
import { startDetection } from "./detection-engine";
import { listEvidence, saveEvidence } from "./evidence-store";
import { createServerEvents } from "./server-events";
import { createFaceMonitor, type FaceMonitor } from "./face-monitor";
import { createInterviewController, type InterviewController } from "./interview-controller";
import { practiceApi, PRACTICE_DURATION_MS } from "./practice";

const requestFrame = (delayMs: number) => broadcast("vision.frameRequested", { delayMs });

// The page shows its own exit dialog; if it has not said so by then, it is broken.
const EXIT_ACK_MS = 2000;
const CLIPBOARD_CLEAR_MS = 5000;
const WATCHDOG_MS = 5000;
const SHUTDOWN_WAIT_MS = 5000;
// IME and on-screen keyboards inject a few keys; more than this in a minute is a program typing.
const INJECTED_LIMIT = 30;
const INJECTED_WINDOW_MS = 60_000;
// Our own crashes are restarted quietly (F1); this many exits in one interview is not chance.
const SENTINEL_EXIT_LIMIT = 3;
const HEALTH_MS = 2000;
// Frames come every few seconds; a gap this long shows "camera needed" well before it counts.
const CAMERA_QUIET_MS = FRAME_GAP_MS / 2;

type FlowOptions = {
  api: InterviewApi;
  vision: VisionApi;
  recorder: ScreenRecorder;
  isReachable: () => Promise<boolean>;
  contract: ContractApi;
  rules: RulesSource;
  openSetupWindow: () => void;
};

// After submit the server gets this run's journal and the strike frames; the local copies
// go once it has them.
const uploadAfterSubmit = async (contract: ContractApi, sessionId: string, interviewId: string) => {
  try {
    const ids = { sessionId, interviewId };
    const journal = await contract.uploadJournal(ids, await readJournal());
    if (journal !== UNSUPPORTED) await markJournalUploaded();
    for (const frame of await listEvidence(sessionId)) {
      const jpeg = await frame.read();
      if (!jpeg) continue;
      if ((await contract.uploadEvidence(sessionId, frame.name, jpeg)) === UNSUPPORTED) break;
      await frame.remove();
    }
    record({ type: "interview.reviewUploaded" });
  } catch (error) {
    logger.warn("post-submit upload failed; kept on this computer", error);
  }
};

// Swaps the setup window for the locked interview window and back, and owns everything
// that lives only while the machine is locked.
export const createInterviewFlow = (options: FlowOptions) => {
  const { api, vision, recorder, openSetupWindow } = options;
  let controller: InterviewController | null = null;
  let window: BrowserWindow | null = null;
  let stopGuard: (() => void) | null = null;
  let stopDetection: (() => void) | null = null;
  let faces: FaceMonitor | null = null;
  let camera: CameraMonitor | null = null;
  let liveTimers: NodeJS.Timeout[] = [];
  let liveListeners: (() => void)[] = [];
  let exitAck: NodeJS.Timeout | null = null;
  let blocker: number | null = null;
  const watchdog = createFrameWatchdog(() => controller?.report("camera_lost", []));
  const governor = createDeviceGovernor();
  const events = createServerEvents(options.contract);
  // The rules in force for this interview, fixed when the window locks.
  let rules: EffectiveRules = options.rules.current();
  // Fixed when the window locks too: practice sends nothing anywhere.
  let practice = false;
  let lastFrameAt = 0;
  let health = "";

  const onSuspend = () => controller?.suspend();
  const onResume = () => controller?.resume();
  const watchPower = (on: boolean) => {
    const method = on ? "on" : "off";
    powerMonitor[method]("suspend", onSuspend);
    powerMonitor[method]("lock-screen", onSuspend);
    powerMonitor[method]("resume", onResume);
    powerMonitor[method]("unlock-screen", onResume);
  };

  // The OS-level lockdown ends with the interview; the window stays locked until the
  // candidate leaves the score page.
  const release = () => {
    stopDetection?.();
    stopDetection = null;
    faces?.stop();
    faces = null;
    camera?.stop();
    camera = null;
    for (const timer of liveTimers) clearInterval(timer);
    liveTimers = [];
    for (const off of liveListeners) off();
    liveListeners = [];
    clipboard.clear();
    void recorder.stop();
    void events.stop();
    void setLockdown(false);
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

  const showNativeExit = async () => {
    if (!window || window.isDestroyed()) return;
    record({ type: "interview.nativeExitShown" });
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
      if (exits >= SENTINEL_EXIT_LIMIT) current.report("protection_stopped", []);
    });

    liveListeners = [() => app.off("accessibility-support-changed", onReader), offInput, offExit];
  };

  // The status line under the header: connection, camera and recording.
  const pushHealth = (current: InterviewController) => {
    const next = {
      online: current.isOnline(),
      camera: Date.now() - lastFrameAt < CAMERA_QUIET_MS,
      recording: practice || recorder.healthy(),
    };
    const key = JSON.stringify(next);
    if (key === health) return;
    health = key;
    broadcast("interview.health", next);
  };

  const startLive = (current: InterviewController) => {
    stopDetection ??= startDetection((found) => current.report(found.code, found.apps));
    camera ??= createCameraMonitor({
      api: vision,
      heldMs: rules.rules.heldSeconds * 1000,
      report: current.report,
      requestFrame,
      hint: (hint) => broadcast("interview.hint", { hint }),
      apiUp: current.isOnline,
      onFallback: (on) => broadcast("vision.fallback", { on }),
      seen: current.noteSeen,
      evidence: (code, jpeg) => {
        const sessionId = current.sessionId();
        if (sessionId && !practice) void saveEvidence(sessionId, code, jpeg);
      },
      localOnly: practice,
    });
    watchdog.frame();
    lastFrameAt = Date.now();
    health = "";
    liveTimers = [
      setInterval(() => watchdog.check(), WATCHDOG_MS),
      // Cloud clipboard sync could carry text off the machine.
      setInterval(() => clipboard.clear(), CLIPBOARD_CLEAR_MS),
      setInterval(() => pushHealth(current), HEALTH_MS),
    ];
    watchSignals(current);
    if (practice) return;
    const sessionId = current.sessionId();
    const interviewId = current.interviewId();
    if (sessionId && interviewId) events.start({ sessionId, interviewId });
    const userId = getSession().user?.id;
    if (interviewId && userId) void recorder.start(interviewId, userId);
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
    clipboard.clear();
    rules = options.rules.current();
    practice = getSession().practice;
    let reviewUploaded = practice;
    const current = createInterviewController({
      api: practice ? practiceApi : api,
      limits: { strikes: rules.rules.strikes, disconnects: rules.rules.disconnects },
      durationMs: practice ? PRACTICE_DURATION_MS : rules.durationMs,
      practice,
      getRoleChoice: () => getEvidence().roleChoice,
      isReachable: options.isReachable,
      heartbeat: practice ? async () => UNSUPPORTED : options.contract.heartbeat,
      modeOf: (code) => rules.modes[code],
      onVisionToken: vision.setToken,
      onChange: (view) => {
        broadcast("interview.changed", view);
        const sessionId = current.sessionId();
        const interviewId = current.interviewId();
        if (view.phase === "ended" && !reviewUploaded && sessionId && interviewId) {
          reviewUploaded = true;
          void uploadAfterSubmit(options.contract, sessionId, interviewId);
        }
      },
      onLiveChange: (live) => (live ? startLive(current) : release()),
    });
    controller = current;

    const opened = createInterviewWindow(() => current.endFor("renderer_crash"));
    window = opened;
    registerWindow(opened, "interview");
    stopGuard = startLockdownGuard(opened, {
      onViolation: (code) => current.report(code, []),
      onEmergency,
      foregroundOwner: foregroundWithSentinel,
    });
    watchPower(true);
    blocker = powerSaveBlocker.start("prevent-display-sleep");
    if (!practice) recorder.prepare();
    // Windows only: log-off or shutdown asks the window first.
    opened.on("session-end", () => void shutdown());
    void setLockdown(true).then((keysBlocked) =>
      record({ type: "lockdown.on", keysBlocked, practice }),
    );
    opened.once("ready-to-show", () => {
      for (const setup of windowsWithRole("setup")) setup.destroy();
    });
  };

  const leave = () => {
    if (!window) return;
    release();
    stopGuard?.();
    stopGuard = null;
    watchPower(false);
    if (blocker !== null) powerSaveBlocker.stop(blocker);
    blocker = null;
    if (exitAck) clearTimeout(exitAck);
    exitAck = null;
    controller?.dispose();
    controller = null;
    openSetupWindow();
    const closing = window;
    window = null;
    if (!closing.isDestroyed()) closing.destroy();
    record({ type: "lockdown.off" });
  };

  // Every camera frame goes to both checks.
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
    if (!current) return;
    if (kind === "camera" && isVirtualCamera(label)) current.report("virtual_camera", [label]);
    if (kind === "camera" && isCaptureCard(label)) record({ type: "media.captureCard", label });
    if (kind === "microphone" && isVirtualAudio(label)) current.report("virtual_audio", [label]);
  };

  const cameraState = (state: CameraState) => {
    record({ type: "camera.state", state });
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
    await current.settle(SHUTDOWN_WAIT_MS);
  };

  return {
    enter,
    leave,
    exit,
    exitShown,
    frame,
    cameraState,
    local,
    speech,
    mediaOpened,
    shutdown,
    governor,
    controller: () => controller,
  };
};

export type InterviewFlow = ReturnType<typeof createInterviewFlow>;
