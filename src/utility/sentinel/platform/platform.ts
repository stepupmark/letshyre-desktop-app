import type { InternetLevel, JoinOutcome, WifiJoin, WifiStatus } from "@shared/wifi/wifi.schema";
import type { DisplayDevice, ProcessInfo, VmHints, WindowInfo } from "@shared/sentinel/deep-rules";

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
  // Freezes every thread of a process, so it cannot react while its tree is being closed.
  suspend: (pid: number) => boolean;
  resume: (pid: number) => void;
  vmHints: () => VmHints;
  // Keyboards and mice as raw input sees them, or null where there is no such list.
  inputDevices: () => { keyboards: number; mice: number } | null;
  // Whether a debugger is attached to us or to main, and main's modules from outside the
  // install folder and the system folders.
  selfCheck: (mainPid: number, installDir: string) => { debugged: boolean; foreign: string[] };
  // The process that owns the focused window, its image name lowercased, or null.
  foregroundProcess: () => { pid: number; name: string | null; fromWindows: boolean } | null;
  // Whether the computer reaches the internet, by the OS's own reckoning. Null where it can't say.
  internet: (() => InternetLevel) | null;
  // Null where the app can't list or join networks itself.
  wifi: {
    look: () => Omit<WifiStatus, "internet">;
    join: (input: WifiJoin) => Promise<JoinOutcome>;
    turnOn: () => boolean;
  } | null;
  driverStore: string;
  // Folders only an administrator can write to, lowercased: Windows and Program Files.
  systemDirs: string[];
  // Folders only the OS itself writes to, lowercased with a trailing separator; anything
  // running from them may draw overlays. Empty on Windows, where Program Files is not enough.
  osDirs: string[];
};
