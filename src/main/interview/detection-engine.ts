import { screen } from "electron";
import { ALL_BLOCKED, displayName } from "@shared/blocklist/blocklist";
import type { ViolationCode, ViolationDecision } from "@shared/interview/violation-policy";
import type { MachineCheck } from "@shared/policy/scan.schema";
import { findAiTools } from "@shared/sentinel/deep-rules";
import type { ThreatType } from "@shared/sentinel/threat.schema";
import { record } from "@main/journal/event-journal";
import { scanMachine } from "@main/scanners/scanners";
import { closeWithSentinel, onProcessStarted } from "@main/sentinel/sentinel-client";

const TICK_MS = 5000;
// Checks in a row that could not answer before that itself is a violation.
const UNVERIFIED_LIMIT = 3;

const THREAT_CODES: Record<ThreatType, ViolationCode> = {
  aiTool: "ai_tool",
  automation: "automation",
  windowTitle: "suspicious_window",
  windowClass: "suspicious_window",
  overlay: "overlay",
  hiddenWindow: "hidden_window",
  renamedApp: "renamed_app",
  remoteSession: "remote_session",
  virtualMachine: "virtual_machine",
  virtualCamera: "virtual_camera",
  virtualAudio: "virtual_audio",
  virtualDisplay: "external_display",
  screenCast: "external_display",
};

export type Finding = { code: ViolationCode; apps: string[] };

// Everything one check found, grouped by code with the apps behind it.
export const findingsOf = ({ display, processes, deep }: MachineCheck): Finding[] => {
  const byCode = new Map<ViolationCode, Set<string>>();
  const add = (code: ViolationCode, app?: string) => {
    const apps = byCode.get(code) ?? new Set<string>();
    if (app) apps.add(app);
    byCode.set(code, apps);
  };
  if (display.status === "violation") {
    add("external_display");
    for (const name of display.extra ?? []) add("external_display", name);
  }
  if (processes.status === "clear") {
    const background = new Set(processes.background);
    for (const image of processes.found) {
      if (!background.has(image)) add("blocked_app", displayName(image));
    }
  }
  if (deep.status === "done")
    for (const threat of deep.result.threats) add(THREAT_CODES[threat.type], threat.name);
  return [...byCode].map(([code, apps]) => ({ code, apps: [...apps] }));
};

// A sentinel that is down, restarting or slow is our fault and never counts against the
// candidate. One that answers while its checks keep failing looks like tampering.
export const unverifiedTracker = () => {
  let unanswered = 0;
  return ({ display, deep }: MachineCheck): boolean => {
    if (deep.status === "indeterminate") return false;
    const failing =
      display.status === "indeterminate" ||
      (deep.result.failed.length > 0 && deep.result.threats.length === 0);
    unanswered = failing ? unanswered + 1 : 0;
    return unanswered >= UNVERIFIED_LIMIT;
  };
};

const BLOCKED = new Set(ALL_BLOCKED);

const CLOSE_AGAIN_MS = 60_000;
const lastClosed = new Map<string, number>();

const closeQuietly = async (image: string) => {
  const now = Date.now();
  if (now - (lastClosed.get(image) ?? -Infinity) < CLOSE_AGAIN_MS) return;
  lastClosed.set(image, now);
  const outcome = await closeWithSentinel({ kind: "app", process: image });
  record({ type: "detection.backgroundClosed", image, outcome });
};

// One tick at the start, then every five seconds, plus one straight away when a blocked
// app starts or a display is plugged in.
// A HIGH finding seen once is checked again this soon, before it can end anything.
const CONFIRM_RESCAN_MS = 3000;

export const startDetection = (
  report: (finding: Finding) => ViolationDecision | null,
): (() => void) => {
  let stopped = false;
  let running = false;
  let silent = 0;
  let flagged = new Set<string>();
  const unverified = unverifiedTracker();

  const tick = async () => {
    if (stopped || running) return;
    running = true;
    try {
      const check = await scanMachine();
      if (stopped) return;
      if (check.deep.status === "indeterminate") {
        if (silent++ === 0) record({ type: "detection.sentinelSilent" });
      } else if (silent > 0) {
        record({ type: "detection.sentinelBack", missed: silent });
        silent = 0;
      }
      const decisions: (ViolationDecision | null)[] = [];
      if (unverified(check)) decisions.push(report({ code: "check_unverified", apps: [] }));
      if (check.deep.status === "done") {
        const flags = new Set(check.deep.result.flags);
        for (const flag of flags) if (!flagged.has(flag)) record({ type: "detection.flag", flag });
        flagged = flags;
      }
      // Started by the system or an updater, not the candidate: closed, never a strike.
      if (check.processes.status === "clear") {
        for (const image of check.processes.background ?? []) void closeQuietly(image);
      }
      for (const finding of findingsOf(check)) decisions.push(report(finding));
      if (decisions.includes("confirm")) setTimeout(() => void tick(), CONFIRM_RESCAN_MS);
    } finally {
      running = false;
    }
  };

  void tick();
  const timer = setInterval(() => void tick(), TICK_MS);
  const nudge = () => void tick();
  const offStarts = onProcessStarted((name, pid) => {
    if (BLOCKED.has(name) || findAiTools([{ pid, ppid: 0, name, path: null }]).length > 0) nudge();
  });
  screen.on("display-added", nudge);

  return () => {
    stopped = true;
    clearInterval(timer);
    offStarts();
    screen.off("display-added", nudge);
  };
};
