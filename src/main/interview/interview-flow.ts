import { app, type BrowserWindow } from "electron";
import type { InterviewApi } from "@main/api/interview.api";
import type { VisionApi } from "@main/api/vision.api";
import type { ScreenRecorder } from "@main/recording/screen-recorder";
import { DEFAULT_INTERVIEW_RULES, interviewDurationMs } from "@main/config/interview-rules";
import { record } from "@main/journal/event-journal";
import { startLockdownGuard } from "@main/lockdown/lockdown-guard";
import { setLockdown } from "@main/sentinel/sentinel-client";
import { getReferencePhoto } from "@main/setup/reference-photo";
import { getEvidence } from "@main/setup/setup-evidence";
import { createInterviewWindow } from "@main/windows/interview-window";
import { broadcast, registerWindow, windowsWithRole } from "@main/windows/window-registry";
import { createDeviceGovernor } from "@main/vision/device-governor";
import { createCameraMonitor, type CameraMonitor } from "./camera-monitor";
import { startDetection } from "./detection-engine";
import { createFaceMonitor, type FaceMonitor } from "./face-monitor";
import { createInterviewController, type InterviewController } from "./interview-controller";

const requestFrame = (delayMs: number) => broadcast("vision.frameRequested", { delayMs });

type FlowOptions = {
  api: InterviewApi;
  vision: VisionApi;
  recorder: ScreenRecorder;
  openSetupWindow: () => void;
};

// Swaps the setup window for the locked interview window and back, and owns everything
// that lives only while the machine is locked.
export const createInterviewFlow = ({ api, vision, recorder, openSetupWindow }: FlowOptions) => {
  let controller: InterviewController | null = null;
  let window: BrowserWindow | null = null;
  let stopGuard: (() => void) | null = null;
  let stopDetection: (() => void) | null = null;
  let faces: FaceMonitor | null = null;
  let camera: CameraMonitor | null = null;
  const governor = createDeviceGovernor();

  // The OS-level lockdown ends with the interview; the window stays locked until the
  // candidate leaves the score page.
  const release = () => {
    stopDetection?.();
    stopDetection = null;
    faces?.stop();
    faces = null;
    camera?.stop();
    camera = null;
    void recorder.stop();
    void setLockdown(false);
  };

  const enter = () => {
    if (window) return;
    governor.reset();
    const current = createInterviewController({
      api,
      limits: {
        strikes: DEFAULT_INTERVIEW_RULES.strikes,
        disconnects: DEFAULT_INTERVIEW_RULES.disconnects,
      },
      durationMs: interviewDurationMs(app.isPackaged),
      getRoleChoice: () => getEvidence().roleChoice,
      onChange: (view) => broadcast("interview.changed", view),
      onLiveChange: (live) => {
        if (!live) {
          release();
          return;
        }
        stopDetection ??= startDetection((found) => current.report(found.code, found.apps));
        camera ??= createCameraMonitor({
          api: vision,
          heldMs: DEFAULT_INTERVIEW_RULES.heldSeconds * 1000,
          report: current.report,
          requestFrame,
          hint: (hint) => broadcast("interview.hint", { hint }),
        });
        const interviewId = current.interviewId();
        if (interviewId) void recorder.start(interviewId);
        const sessionId = current.sessionId();
        if (sessionId) {
          faces ??= createFaceMonitor({
            api: vision,
            sessionId,
            reference: getReferencePhoto(),
            limits: {
              inARow: DEFAULT_INTERVIEW_RULES.faceInARow,
              total: DEFAULT_INTERVIEW_RULES.faceTotal,
            },
            onMismatchLimit: () => current.endFor("face_mismatch"),
            onCounted: current.flagIdentity,
            requestFrame,
          });
        }
      },
    });
    controller = current;

    const opened = createInterviewWindow();
    window = opened;
    registerWindow(opened, "interview");
    stopGuard = startLockdownGuard(opened, {
      onViolation: (code) => current.report(code, []),
      onEmergency: () => broadcast("interview.exitRequested", {}),
    });
    void setLockdown(true).then((keysBlocked) => record({ type: "lockdown.on", keysBlocked }));
    opened.once("ready-to-show", () => {
      for (const setup of windowsWithRole("setup")) setup.destroy();
    });
  };

  const leave = () => {
    if (!window) return;
    release();
    stopGuard?.();
    stopGuard = null;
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
    void faces?.frame(jpeg);
    void camera?.frame(jpeg);
  };

  return { enter, leave, frame, governor, controller: () => controller };
};

export type InterviewFlow = ReturnType<typeof createInterviewFlow>;
