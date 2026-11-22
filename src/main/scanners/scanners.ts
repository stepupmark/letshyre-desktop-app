import { app, screen } from "electron";
import { ALL_BLOCKED } from "@shared/blocklist/blocklist";
import type { DisplayScan, MachineCheck } from "@shared/policy/scan.schema";
import type { MachineScan } from "@shared/sentinel/sentinel-protocol";
import { scanWithSentinel } from "@main/sentinel/sentinel-client";
import { matchRunning } from "./process-list";

// Developers usually have a browser or chat app open. A packaged build ignores this.
const fakeScan = (): string | undefined =>
  app.isPackaged ? undefined : process.env["PROCTOR_FAKE_SCAN"];
const isFakeClean = (): boolean => fakeScan() === "clean";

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
  const scan = await scanWithSentinel();
  const isDirty = fakeScan() === "dirty";
  const display: DisplayScan = isDirty
    ? { status: "violation", count: 2, extra: ["DELL U2720Q"], duplicate: false }
    : scanDisplays(scan);
  if (!scan) {
    threatPids = new Set();
    return { display, processes: { status: "indeterminate" }, deep: { status: "indeterminate" } };
  }
  const deep = isDirty
    ? DIRTY_DEEP
    : isFakeClean()
      ? { ...scan.deep, threats: [], notices: [] }
      : scan.deep;
  threatPids = new Set(deep.threats.flatMap((threat) => threat.pid ?? []));
  const found = isDirty
    ? DIRTY_FOUND
    : isFakeClean()
      ? []
      : matchRunning(scan.processes, ALL_BLOCKED);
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
