import type { TerminationReason } from "@shared/interview/termination";
import type { AppState, ViolationCode } from "@shared/interview/violation-policy";

type ViolationCopy = { title: string; description: string };

const electron = <K extends string>(key: K) =>
  ({
    title: `violations.electron.${key}.title`,
    description: `violations.electron.${key}.description`,
  }) as const;

export const VIOLATION_COPY = {
  blocked_app: electron("blockedApp"),
  ai_tool: electron("aiTool"),
  renamed_app: electron("renamedApp"),
  automation: electron("generic"),
  remote_session: electron("remoteSession"),
  virtual_machine: electron("virtualMachine"),
  check_unverified: electron("securityMonitor"),
  overlay: electron("overlay"),
  hidden_window: electron("overlay"),
  suspicious_window: electron("generic"),
  virtual_camera: electron("virtualCamera"),
  virtual_audio: electron("generic"),
  external_display: electron("externalDisplay"),
  window_minimize: electron("windowAction"),
  close_attempt: electron("windowAction"),
  focus_lost: {
    title: "violations.windowFocus.title",
    description: "violations.windowFocus.description",
  },
  fullscreen_exit: {
    title: "violations.fullscreenExit.title",
    description: "violations.fullscreenExit.description",
  },
  no_face: { title: "violations.noFace.title", description: "violations.noFace.description" },
  multiple_faces: {
    title: "violations.multipleFaces.title",
    description: "violations.multipleFaces.description",
  },
  phone: { title: "violations.cellPhone.title", description: "violations.cellPhone.description" },
  device: {
    title: "violations.prohibitedObject.title",
    description: "violations.prohibitedObject.description",
  },
  camera_lost: {
    title: "violations.cameraLost.title",
    description: "violations.cameraLost.description",
  },
  system_suspend: {
    title: "violations.systemSuspend.title",
    description: "violations.systemSuspend.description",
  },
  screen_reader: {
    title: "violations.screenReader.title",
    description: "violations.screenReader.description",
  },
  injected_input: {
    title: "violations.injectedInput.title",
    description: "violations.injectedInput.description",
  },
  camera_frozen: {
    title: "violations.cameraFrozen.title",
    description: "violations.cameraFrozen.description",
  },
  camera_covered: {
    title: "violations.cameraCovered.title",
    description: "violations.cameraCovered.description",
  },
  protection_stopped: {
    title: "violations.protectionStopped.title",
    description: "violations.protectionStopped.description",
  },
} as const satisfies Record<ViolationCode, ViolationCopy>;

// The candidate can't close an app behind the locked screen, so these say what we did.
export const APP_STATE_COPY = {
  open: { title: null, description: "strike.app.open" },
  denied: { title: null, description: "strike.app.denied" },
  reopened: { title: "strike.app.reopenedTitle", description: "strike.app.reopened" },
  // "open" once a later try worked.
  closed: { title: "strike.app.closedTitle", description: "strike.app.closedNow" },
} as const satisfies Record<AppState | "closed", { title: string | null; description: string }>;

const termination = <K extends string>(key: K) =>
  ({ title: `termination.${key}.title`, description: `termination.${key}.description` }) as const;

export const IDENTITY_COPY = {
  title: "violations.faceMismatch.title",
  description: "violations.faceMismatch.description",
} as const;

// Detector labels to the words the candidate reads.
export const OBJECT_NAMES = {
  "cell phone": "violations.objects.cellPhone",
  laptop: "violations.objects.laptop",
  book: "violations.objects.book",
} as const;

export const TERMINATION_COPY = {
  violation_limit: termination("violationLimit"),
  face_mismatch: termination("faceMismatch"),
  network_disconnects: termination("networkDisconnects"),
  time_expired: termination("timeExpired"),
  electron_security: termination("electronSecurity"),
  candidate_exit: termination("generic"),
  renderer_crash: termination("rendererCrash"),
  system_shutdown: termination("systemShutdown"),
  question_unavailable: termination("questionUnavailable"),
} as const satisfies Record<TerminationReason, ViolationCopy>;
