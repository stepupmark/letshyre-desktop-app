import { app, screen } from "electron";
import { ALL_BLOCKED } from "@shared/blocklist/blocklist";
import type { DisplayScan, MachineCheck } from "@shared/policy/scan.schema";
import type { MachineScan } from "@shared/sentinel/sentinel-protocol";
import { scanWithSentinel } from "@main/sentinel/sentinel-client";
import { matchRunning } from "./process-list";

// Developers usually have a browser or chat app open. A packaged build ignores this.
const isFakeClean = (): boolean => !app.isPackaged && process.env["PROCTOR_FAKE_SCAN"] === "clean";

// PIDs from the latest deep scan's threats. Only these may be closed by PID.
let threatPids = new Set<number>();

export const isThreatPid = (pid: number): boolean => threatPids.has(pid);

// Windows' Duplicate mode shows one logical display for two panels, so the sentinel's
// physical count is required there; elsewhere the logical count is all there is.
const scanDisplays = (scan: MachineScan | null): DisplayScan => {
  let logical: number;
  try {
    logical = screen.getAllDisplays().length;
  } catch {
    return { status: "indeterminate" };
  }
  if (process.platform === "win32" && scan?.monitors == null) return { status: "indeterminate" };
  const count = Math.max(logical, scan?.monitors ?? 0);
  return { status: count > 1 ? "violation" : "clear", count };
};

export const scanMachine = async (): Promise<MachineCheck> => {
  const scan = await scanWithSentinel();
  const display = scanDisplays(scan);
  if (!scan) {
    threatPids = new Set();
    return { display, processes: { status: "indeterminate" }, deep: { status: "indeterminate" } };
  }
  const deep = isFakeClean() ? { ...scan.deep, threats: [], notices: [] } : scan.deep;
  threatPids = new Set(deep.threats.flatMap((threat) => threat.pid ?? []));
  return {
    display,
    processes: {
      status: "clear",
      found: isFakeClean() ? [] : matchRunning(scan.processes, ALL_BLOCKED),
    },
    deep: { status: "done", result: deep },
  };
};
