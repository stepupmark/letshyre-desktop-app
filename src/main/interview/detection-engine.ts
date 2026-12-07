import { screen } from "electron";
import { displayName } from "@shared/blocklist/blocklist";
import type { ViolationCode, ViolationDecision } from "@shared/interview/violation-policy";
import type { MachineCheck } from "@shared/policy/scan.schema";
import { isSuspiciousStart } from "@shared/sentinel/deep-rules";
import type { ThreatType } from "@shared/sentinel/threat.schema";
import { record } from "@main/journal/event-journal";
import { scanMachine } from "@main/scanners/scanners";
import { closeWithSentinel, keepClosed, onProcessStarted } from "@main/sentinel/sentinel-client";

const TICK_MS = 5000;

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

export const scanHealth = ({
  display,
  deep,
}: MachineCheck): "unavailable" | "partial" | "ready" => {
  if (deep.status === "indeterminate") return "unavailable";
  return deep.result.failed.length > 0 || display.status === "indeterminate" ? "partial" : "ready";
};

const CLOSE_AGAIN_MS = 60_000;
const lastClosed = new Map<string, number>();

const closeQuietly = async (image: string) => {
  keepClosed(image);
  const now = Date.now();
  if (now - (lastClosed.get(image) ?? -Infinity) < CLOSE_AGAIN_MS) return;
  lastClosed.set(image, now);
  const outcome = await closeWithSentinel({ kind: "app", process: image });
  record({ type: "detection.backgroundClosed", image, outcome });
};

// A HIGH finding seen once is checked again this soon, before it can end anything.
const CONFIRM_RESCAN_MS = 3000;

// One tick at the start, then every five seconds, plus one straight away when a suspicious
// app starts or a display is plugged in.
export const startDetection = (
  report: (finding: Finding) => ViolationDecision | null,
  onHealth: (ready: boolean) => void,
): (() => void) => {
  let stopped = false;
  let running = false;
  let health = "ready";
  let flagged = new Set<string>();

  const tick = async () => {
    if (stopped || running) return;
    running = true;
    try {
      const check = await scanMachine();
      if (stopped) return;
      const nextHealth = scanHealth(check);
      if (nextHealth !== health) {
        health = nextHealth;
        onHealth(health === "ready");
        record({ type: "detection.scanHealth", status: health });
      }
      const decisions: (ViolationDecision | null)[] = [];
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
  const offStarts = onProcessStarted((name) => {
    if (isSuspiciousStart(name)) nudge();
  });
  screen.on("display-added", nudge);

  return () => {
    stopped = true;
    clearInterval(timer);
    offStarts();
    screen.off("display-added", nudge);
  };
};
