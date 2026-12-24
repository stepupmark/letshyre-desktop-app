import { dirname } from "node:path";
import { ALL_BLOCKED } from "@shared/blocklist/blocklist";
import {
  findAiTools,
  findAutomation,
  findDisplayThreats,
  findRenamedApps,
  findVirtualAudio,
  findVirtualCameras,
  findWindowThreats,
  isOverlayCandidate,
  keepPersistent,
  vmSignals,
  type ProcessInfo,
} from "@shared/sentinel/deep-rules";
import type { MachineScan } from "@shared/sentinel/sentinel-protocol";
import type { Threat } from "@shared/sentinel/threat.schema";
import type { Platform } from "./platform/platform";

// Device lists rarely change and are the slowest queries, so they are reused for a while.
const CAMERA_CACHE_MS = 60_000;
const AUDIO_CACHE_MS = 180_000;
const SLOW_FLAGS_MS = 60_000;

const BLOCKED = new Set(ALL_BLOCKED);

type Cached<T> = { at: number; value: T } | null;

const cached = <T>(maxAge: number, read: () => T) => {
  let entry: Cached<T> = null;
  return (now: number): T => {
    if (entry && now - entry.at < maxAge) return entry.value;
    const value = read();
    entry = { at: now, value };
    return value;
  };
};

export const createMachineScan = (
  platform: Platform,
  ownPaths: ReadonlySet<string>,
  devAllowed: ReadonlySet<string> = new Set(),
) => {
  let firstSeen = new Map<string, number>();
  let originals = new Map<string, string | null>();
  const cameras = cached(CAMERA_CACHE_MS, platform.cameraNames);
  const audio = cached(AUDIO_CACHE_MS, platform.audioDeviceNames);
  const vmHints = cached(SLOW_FLAGS_MS, platform.vmHints);
  const self = cached(SLOW_FLAGS_MS, () =>
    platform.selfCheck(process.ppid, dirname(process.execPath).toLowerCase()),
  );

  // A running process's file does not change, so its version resource is read once per process.
  const originalNames = (procs: readonly ProcessInfo[]): Map<string, string | null> => {
    const next = new Map<string, string | null>();
    const byPath = new Map<string, string | null>();
    for (const proc of procs) {
      if (!proc.path) continue;
      const key = `${proc.pid}:${proc.path}`;
      const known = originals.has(key) ? originals.get(key) : byPath.get(proc.path);
      const name = known === undefined ? platform.originalName(proc.path) : known;
      next.set(key, name);
      byPath.set(proc.path, name);
    }
    originals = next;
    return byPath;
  };

  return (): MachineScan => {
    const now = Date.now();
    // Every rule below sees the same list, so an allowed app's windows are skipped too.
    const procs = platform.processes().filter((proc) => !devAllowed.has(proc.name.toLowerCase()));
    const threats: Threat[] = [];
    const notices: string[] = [];
    const failed: string[] = [];
    const flags: string[] = devAllowed.size > 0 ? [`devAllow:${[...devAllowed].join(",")}`] : [];
    const check = (name: string, run: () => void) => {
      try {
        run();
      } catch (error) {
        failed.push(name);
        flags.push(`checkFailed:${name}:${error instanceof Error ? error.message : String(error)}`);
      }
    };

    check("aiTools", () => threats.push(...findAiTools(procs)));
    check("automation", () => threats.push(...findAutomation(procs)));
    let windowed: string[] | null = null;
    check("windows", () => {
      const windows = platform.windows();
      const owners = new Set(windows.map((win) => win.pid));
      // Run as administrator: its path cannot be read, so the path checks cannot see it.
      for (const proc of procs) {
        if (owners.has(proc.pid) && !proc.path) flags.push(`elevatedWindow:${proc.name}`);
      }
      // macOS has no window list yet, so there nothing may pass as running in the background.
      if (process.platform === "win32")
        windowed = [
          ...new Set(
            procs.filter((proc) => owners.has(proc.pid)).map((proc) => proc.name.toLowerCase()),
          ),
        ];
      const overlays = windows.filter(isOverlayCandidate).map((win) => win.id);
      const tracked = keepPersistent(firstSeen, overlays, now);
      firstSeen = tracked.firstSeen;
      threats.push(
        ...findWindowThreats(windows, {
          procs,
          persistent: tracked.persistent,
          ownPaths,
          systemDirs: platform.systemDirs,
          osDirs: platform.osDirs,
          driverStore: platform.driverStore,
        }),
      );
    });
    check("renamedApps", () =>
      threats.push(...findRenamedApps(procs, originalNames(procs), ownPaths)),
    );
    check("remoteSession", () => {
      if (platform.remoteSession()) threats.push({ type: "remoteSession", name: "" });
    });
    check("virtualMachine", () => {
      if (platform.virtualMachine(procs)) threats.push({ type: "virtualMachine", name: "" });
    });
    check("virtualCamera", () => {
      const found = findVirtualCameras(cameras(now), procs, platform.obsVirtualCamLive());
      threats.push(...found.threats);
      notices.push(...found.notices);
    });
    check("virtualAudio", () => {
      const found = findVirtualAudio(audio(now), procs);
      threats.push(...found.threats);
      notices.push(...found.notices);
    });

    // Flags never block, so one that errors is itself only a flag, never a failed check.
    const flag = (name: string, run: () => void) => {
      try {
        run();
      } catch {
        flags.push(`flagFailed:${name}`);
      }
    };
    flag("vm", () => {
      for (const signal of vmSignals(vmHints(now))) flags.push(`vmSignal:${signal}`);
    });
    flag("inputDevices", () => {
      const devices = platform.inputDevices();
      if (devices) flags.push(`inputDevices:keyboards=${devices.keyboards},mice=${devices.mice}`);
    });
    flag("self", () => {
      const { debugged, foreign } = self(now);
      if (debugged) flags.push("debuggerAttached");
      for (const path of foreign) flags.push(`foreignModule:${path}`);
    });

    let monitors: number | null = null;
    check("displays", () => {
      const devices = platform.displays();
      monitors = devices?.length ?? null;
      if (devices) threats.push(...findDisplayThreats(devices));
    });

    const threatPids = new Set(threats.map((threat) => threat.pid));
    const paths: Record<string, string> = {};
    for (const { name, pid, path } of procs) {
      if (!path) continue;
      if (BLOCKED.has(name.toLowerCase())) paths[name.toLowerCase()] ??= path;
      if (threatPids.has(pid)) paths[pid] = path;
    }

    return {
      paths,
      processes: [...new Set(procs.map((proc) => proc.name.toLowerCase()))],
      monitors,
      windowed,
      deep: { threats, notices, failed, flags: flags.map((text) => text.slice(0, 300)) },
    };
  };
};
