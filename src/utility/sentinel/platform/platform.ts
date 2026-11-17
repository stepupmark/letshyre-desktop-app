import type { DisplayDevice, ProcessInfo, WindowInfo } from "@shared/sentinel/deep-rules";

// What the sentinel needs from the OS. Every method throws when the OS call fails, so a
// failure is never mistaken for "nothing found".
export type Platform = {
  processes: () => ProcessInfo[];
  // Visible top-level windows. Empty where the platform has no binding yet.
  windows: () => WindowInfo[];
  remoteSession: () => boolean;
  virtualMachine: (procs: readonly ProcessInfo[]) => boolean;
  cameraNames: () => string[];
  // Whether OBS's virtual camera is on. Null where that cannot be told apart from installed.
  obsVirtualCamLive: () => boolean | null;
  audioDeviceNames: () => string[];
  // Active monitors, physical or virtual, or null where the platform cannot list them.
  displays: () => DisplayDevice[] | null;
  // OriginalFilename from the executable's version resource.
  originalName: (path: string) => string | null;
  // False when the process could not be opened or ended.
  terminate: (pid: number) => boolean;
  // Lowercased image name of the process that owns the focused window, or null.
  foregroundProcess: () => string | null;
  driverStore: string;
};
