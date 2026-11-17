import { execFileSync } from "node:child_process";
import { basename } from "node:path";
import { z } from "zod";
import type { ProcessInfo } from "@shared/sentinel/deep-rules";
import type { Platform } from "./platform";

const TIMEOUT_MS = 8000;

const cameraListSchema = z.object({
  SPCameraDataType: z
    .array(z.object({ _name: z.string() }).transform((camera) => camera["_name"]))
    .catch([]),
});

const run = (command: string, args: string[]): string =>
  execFileSync(command, args, { encoding: "utf8", timeout: TIMEOUT_MS });

// Command-line tools for now, as v1's agent used. Window and audio checks wait for native
// macOS bindings; the process blocklist still covers the apps behind them.
export const createDarwinPlatform = (): Platform => ({
  processes: (): ProcessInfo[] =>
    run("ps", ["-axo", "pid=,ppid=,comm="])
      .split("\n")
      .flatMap((line) => {
        const match = /^\s*(\d+)\s+(\d+)\s+(.+)$/.exec(line);
        if (!match) return [];
        const path = match[3]?.trim() ?? "";
        return [{ pid: Number(match[1]), ppid: Number(match[2]), name: basename(path), path }];
      }),
  windows: () => [],
  remoteSession: () => false,
  virtualMachine: () => run("sysctl", ["-n", "kern.hv_vmm_present"]).trim() === "1",
  cameraNames: () =>
    cameraListSchema.parse(
      JSON.parse(run("system_profiler", ["SPCameraDataType", "-json"]) || "{}"),
    ).SPCameraDataType,
  obsVirtualCamLive: () => null,
  audioDeviceNames: () => [],
  displays: () => null,
  originalName: () => null,
  terminate: (pid) => {
    try {
      process.kill(pid, "SIGKILL");
      return true;
    } catch {
      return false;
    }
  },
  driverStore: "",
  systemDirs: [],
  foregroundProcess: () => null,
  vmHints: () => ({ biosVersion: "", disk: "", services: [] }),
  inputDevices: () => null,
  selfCheck: () => ({ debugged: false, foreign: [] }),
});
