import { statSync } from "node:fs";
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
  type ProcessInfo,
} from "@shared/sentinel/deep-rules";
import type { MachineScan } from "@shared/sentinel/sentinel-protocol";
import type { Threat } from "@shared/sentinel/threat.schema";
import type { Platform } from "./platform/platform";

// Device lists rarely change and are the slowest queries, so they are reused for a while.
const CAMERA_CACHE_MS = 60_000;
const AUDIO_CACHE_MS = 180_000;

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

export const createMachineScan = (platform: Platform, ownPaths: ReadonlySet<string>) => {
  let firstSeen = new Map<string, number>();
  let originals = new Map<string, { key: string; name: string | null }>();
  const cameras = cached(CAMERA_CACHE_MS, platform.cameraNames);
  const audio = cached(AUDIO_CACHE_MS, platform.audioDeviceNames);

  // Version resources are re-read only when the file changes.
  const originalNames = (procs: readonly ProcessInfo[]): Map<string, string | null> => {
    const next = new Map<string, { key: string; name: string | null }>();
    for (const path of new Set(procs.flatMap((proc) => proc.path ?? []))) {
      try {
        const stat = statSync(path);
        const key = `${stat.mtimeMs}:${stat.size}`;
        const known = originals.get(path);
        next.set(path, known?.key === key ? known : { key, name: platform.originalName(path) });
      } catch {
        continue;
      }
    }
    originals = next;
    return new Map([...next].map(([path, entry]) => [path, entry.name]));
  };

  return (): MachineScan => {
    const now = Date.now();
    const procs = platform.processes();
    const threats: Threat[] = [];
    const notices: string[] = [];
    const failed: string[] = [];
    const check = (name: string, run: () => void) => {
      try {
        run();
      } catch {
        failed.push(name);
      }
    };

    check("aiTools", () => threats.push(...findAiTools(procs)));
    check("automation", () => threats.push(...findAutomation(procs)));
    check("windows", () => {
      const windows = platform.windows();
      const overlays = windows.filter(isOverlayCandidate).map((win) => win.id);
      const tracked = keepPersistent(firstSeen, overlays, now);
      firstSeen = tracked.firstSeen;
      threats.push(
        ...findWindowThreats(windows, {
          procs,
          persistent: tracked.persistent,
          ownPaths,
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
    check("virtualAudio", () => threats.push(...findVirtualAudio(audio(now))));

    let monitors: number | null = null;
    check("displays", () => {
      const devices = platform.displays();
      monitors = devices?.length ?? null;
      if (devices) threats.push(...findDisplayThreats(devices));
    });

    return {
      processes: [...new Set(procs.map((proc) => proc.name.toLowerCase()))],
      monitors,
      deep: { threats, notices, failed },
    };
  };
};
