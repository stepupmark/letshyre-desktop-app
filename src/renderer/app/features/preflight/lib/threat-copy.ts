import type { ThreatType } from "@shared/sentinel/threat.schema";

export const THREAT_LABELS = {
  aiTool: "preflightResults.threatAiTool",
  automation: "preflightResults.threatAutomation",
  windowTitle: "preflightResults.threatWindowTitle",
  windowClass: "preflightResults.threatWindowClass",
  overlay: "preflightResults.threatOverlay",
  hiddenWindow: "preflightResults.threatHiddenWindow",
  renamedApp: "preflightResults.threatRenamedApp",
  remoteSession: "preflightResults.threatRemoteSession",
  virtualMachine: "preflightResults.threatVirtualMachine",
  virtualCamera: "preflightResults.threatVirtualCamera",
  virtualAudio: "preflightResults.threatVirtualAudio",
  virtualDisplay: "preflightResults.threatVirtualDisplay",
  screenCast: "preflightResults.threatScreenCast",
} as const satisfies Record<ThreatType, string>;

type HintKey =
  | "preflightResults.threatRemoteSessionHint"
  | "preflightResults.threatVirtualMachineHint"
  | "preflightResults.threatVirtualCameraHint"
  | "preflightResults.threatVirtualDisplayHint"
  | "preflightResults.threatScreenCastHint";

// Threats nothing can close from here get a hint on what to do instead.
export const THREAT_HINTS: Partial<Record<ThreatType, HintKey>> = {
  remoteSession: "preflightResults.threatRemoteSessionHint",
  virtualMachine: "preflightResults.threatVirtualMachineHint",
  virtualCamera: "preflightResults.threatVirtualCameraHint",
  virtualDisplay: "preflightResults.threatVirtualDisplayHint",
  screenCast: "preflightResults.threatScreenCastHint",
};
