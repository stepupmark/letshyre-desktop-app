import { app, screen } from "electron";
import { ALL_BLOCKED } from "@shared/blocklist/blocklist";
import type { DisplayScan, MachineCheck } from "@shared/policy/scan.schema";
import type { CloseTarget } from "@shared/sentinel/close-plan";
import type { MachineScan } from "@shared/sentinel/sentinel-protocol";
import { getConfig } from "@main/config/app-config";
import { nativeIntegrityFlags } from "@main/security/native-integrity";
import { proxyFlags } from "@main/security/network-trust";
import { scanWithSentinel } from "@main/sentinel/sentinel-client";
import { fakeScanMode } from "./fake-scan";
import { matchRunning } from "./process-list";
import { storeLogo } from "./store-logo";

const fakeScan = () => fakeScanMode(app.isPackaged, process.env["PROCTOR_FAKE_SCAN"]);

// "dirty" shows every kind of problem at once, so the screens that handle them can be seen.
const DIRTY_DEEP: MachineScan["deep"] = {
  threats: [
    { type: "windowTitle", name: "Claude", pid: 999_001 },
    { type: "virtualMachine", name: "VirtualBox" },
  ],
  notices: ["OBS Virtual Camera"],
  failed: [],
};
const DIRTY_FOUND = ["claude.exe", "chrome.exe", "zoom.exe"];

// PIDs from the latest deep scan's threats. Only these may be closed by PID.
let threatPids = new Set<number>();

export const isThreatPid = (pid: number): boolean => threatPids.has(pid);

let foundPaths: MachineScan["paths"] = {};

// Only programs the latest scan found have an icon to give.
export const foundIcon = async (target: CloseTarget): Promise<string | null> => {
  const path = foundPaths[target.kind === "app" ? target.process : target.pid];
  if (!path) return null;
  try {
    const icon = (await storeLogo(path)) ?? (await app.getFileIcon(path, { size: "large" }));
    return icon.isEmpty() ? null : icon.toDataURL();
  } catch {
    return null;
  }
};

// Windows' Duplicate mode shows one logical display for two panels, so the sentinel's
// physical count is required there; elsewhere the logical count is all there is.
const scanDisplays = (scan: MachineScan | null): DisplayScan => {
  let displays: Electron.Display[];
  let primary: number;
  try {
    displays = screen.getAllDisplays();
    primary = screen.getPrimaryDisplay().id;
  } catch {
    return { status: "indeterminate" };
  }
  if (process.platform === "win32" && scan?.monitors == null) return { status: "indeterminate" };
  const logical = displays.length;
  const count = Math.max(logical, scan?.monitors ?? 0);
  if (count <= 1) return { status: "clear", count };
  const extra = displays
    .filter((display) => display.id !== primary && display.label)
    .map((display) => display.label);
  return { status: "violation", count, extra, duplicate: logical === 1 };
};

export const scanMachine = async (): Promise<MachineCheck> => {
  const mode = fakeScan();
  const fixture: MachineScan = {
    paths: {},
    processes: [],
    monitors: 1,
    windowed: [],
    deep: { threats: [], notices: [], failed: [] },
  };
  const scan = mode ? fixture : await scanWithSentinel();
  foundPaths = scan?.paths ?? {};
  const isDirty = mode === "dirty";
  const display: DisplayScan = isDirty
    ? { status: "violation", count: 2, extra: ["DELL U2720Q"], duplicate: false }
    : mode === "clean"
      ? { status: "clear", count: 1 }
      : scanDisplays(scan);
  if (!scan) {
    threatPids = new Set();
    return { display, processes: { status: "indeterminate" }, deep: { status: "indeterminate" } };
  }
  const trust = mode
    ? []
    : [...(await proxyFlags(getConfig().apiBaseUrl)), ...nativeIntegrityFlags()];
  const deep = isDirty
    ? DIRTY_DEEP
    : { ...scan.deep, flags: [...(scan.deep.flags ?? []), ...trust] };
  threatPids = new Set(deep.threats.flatMap((threat) => threat.pid ?? []));
  const found = isDirty ? DIRTY_FOUND : matchRunning(scan.processes, ALL_BLOCKED);
  const windowed = scan.windowed ? new Set(scan.windowed) : null;
  return {
    display,
    processes: {
      status: "clear",
      found,
      background: windowed ? found.filter((image) => !windowed.has(image)) : [],
    },
    deep: { status: "done", result: deep },
  };
};
