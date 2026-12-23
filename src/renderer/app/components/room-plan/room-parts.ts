import type { ViolationCode } from "@shared/interview/violation-policy";

export type RoomPart =
  | "screen"
  | "display"
  | "camera"
  | "microphone"
  | "keyboard"
  | "computer"
  | "network"
  | "phone"
  | "you"
  | "people";

export const VIOLATION_PART = {
  blocked_app: "screen",
  ai_tool: "screen",
  renamed_app: "screen",
  automation: "keyboard",
  remote_session: "network",
  virtual_machine: "computer",
  check_unverified: "computer",
  overlay: "screen",
  hidden_window: "screen",
  suspicious_window: "screen",
  virtual_camera: "camera",
  virtual_audio: "microphone",
  external_display: "display",
  focus_lost: "screen",
  window_minimize: "screen",
  close_attempt: "screen",
  fullscreen_exit: "screen",
  no_face: "you",
  multiple_faces: "people",
  phone: "phone",
  device: "phone",
  camera_lost: "camera",
  system_suspend: "computer",
  screen_reader: "screen",
  injected_input: "keyboard",
  protection_stopped: "computer",
  camera_checks_blocked: "network",
  camera_frozen: "camera",
  camera_covered: "camera",
} as const satisfies Record<ViolationCode, RoomPart>;
