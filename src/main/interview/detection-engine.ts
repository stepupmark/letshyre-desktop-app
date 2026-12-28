import { screen } from "electron";
import { displayName, isRemoteControl } from "@shared/blocklist/blocklist";
import type {
  AppState,
  ViolationCode,
  ViolationDecision,
} from "@shared/interview/violation-policy";
import type { MachineCheck } from "@shared/policy/scan.schema";
import { isSuspiciousStart } from "@shared/sentinel/deep-rules";
import type { CloseTarget } from "@shared/sentinel/close-plan";
import type { ThreatType } from "@shared/sentinel/threat.schema";
import { record } from "@main/journal/event-journal";
import { scanMachine } from "@main/scanners/scanners";
import { closeWithSentinel, keepClosed, onProcessStarted } from "@main/sentinel/sentinel-client";
import { createAppCloser, type FoundApp } from "./app-closer";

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

// What one check found that has no program to close, such as a display or a remote session.
export const findingsOf = ({ display, deep }: MachineCheck): Finding[] => {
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
  if (deep.status === "done") {
    for (const { type, name, pid } of deep.result.threats) if (!pid) add(THREAT_CODES[type], name);
  }
  return [...byCode].map(([code, apps]) => ({ code, apps: [...apps] }));
};

// Shown for an app that breaks several rules, and counted once: the most serious first.
const APP_CODES: readonly ViolationCode[] = [
  "ai_tool",
  "renamed_app",
  "blocked_app",
  "automation",
  "hidden_window",
  "overlay",
];
const seriousness = (code: ViolationCode): number => {
  const at = APP_CODES.indexOf(code);
  return at < 0 ? APP_CODES.length : at;
};

// Every program one check found that we could close, each listed once however many rules it
// breaks or processes it runs.
export const appsOf = ({ processes, deep }: MachineCheck): FoundApp[] => {
  const byName = new Map<string, FoundApp>();
  const nameOfPid = new Map<number, string>();
  const add = (name: string, code: ViolationCode, target: CloseTarget) => {
    const app = byName.get(name);
    if (!app) {
      byName.set(name, { name, code, targets: [target], remote: isRemoteControl(name) });
      return;
    }
    if (seriousness(code) < seriousness(app.code)) app.code = code;
    // Closing by name already takes the whole app.
    const isNew = app.targets.every(
      (known) => known.kind === "pid" && target.kind === "pid" && known.pid !== target.pid,
    );
    if (isNew) app.targets.push(target);
  };
  if (processes.status === "clear") {
    const background = new Set(processes.background);
    for (const image of processes.found) {
      if (!background.has(image))
        add(displayName(image), "blocked_app", { kind: "app", process: image });
    }
  }
  if (deep.status !== "done") return [...byName.values()];
  for (const { type, name, pid } of deep.result.threats) {
    if (!pid) continue;
    const known = nameOfPid.get(pid);
    nameOfPid.set(pid, known ?? name);
    add(known ?? name, THREAT_CODES[type], { kind: "pid", pid });
  }
  return [...byName.values()].toSorted((a, b) => seriousness(a.code) - seriousness(b.code));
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

const closeQuietly = async (image: string, warned: boolean) => {
  // Kept closed, it would never be seen opening again, which counts once there was a warning.
  if (!warned) keepClosed(image);
  const now = Date.now();
  if (!warned && now - (lastClosed.get(image) ?? -Infinity) < CLOSE_AGAIN_MS) return;
  lastClosed.set(image, now);
  const outcome = await closeWithSentinel({ kind: "app", process: image });
  record({ type: "detection.backgroundClosed", image, outcome });
};

// A finding with no program to close is checked again this soon before it can count.
const CONFIRM_RESCAN_MS = 3000;
// Between looks at an app that has started but shows no window yet.
const WINDOW_RESCAN_MS = 1000;

type DetectionOptions = {
  report: (code: ViolationCode, apps: string[], app?: AppState | null) => ViolationDecision | null;
  // A rule in flag mode only watches: the program may be there for an accommodation.
  isFlagged: (code: ViolationCode) => boolean;
  // A browser Windows opened for a network's login page, closed elsewhere.
  isExpected: (app: string) => boolean;
  onClosed: (apps: string[]) => void;
  onCleared: () => void;
  onHealth: (ready: boolean) => void;
};

// One tick at the start, then every five seconds, plus one straight away when a suspicious
// app starts or a display is plugged in.
export const startDetection = (options: DetectionOptions) => {
  const { report, isFlagged, isExpected, onHealth } = options;
  const closer = createAppCloser({
    close: closeWithSentinel,
    report,
    onClosed: options.onClosed,
    onCleared: options.onCleared,
  });
  let unsettled = new Set<ViolationCode>();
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
      if (check.deep.status === "done") {
        const flags = new Set(check.deep.result.flags);
        for (const flag of flags) if (!flagged.has(flag)) record({ type: "detection.flag", flag });
        flagged = flags;
      }
      // Started by the system or an updater, not the candidate: closed, never a strike.
      if (check.processes.status === "clear") {
        const hidden = check.processes.background ?? [];
        const waiting = closer.waitingFor(hidden.map(displayName));
        for (const image of hidden) {
          const name = displayName(image);
          if (!waiting.has(name)) void closeQuietly(image, closer.wasClosed(name));
        }
        if (waiting.size > 0) setTimeout(() => void tick(), WINDOW_RESCAN_MS);
      }
      const apps = appsOf(check).filter(({ name }) => !isExpected(name));
      for (const { code, name } of apps) if (isFlagged(code)) report(code, [name]);
      if (check.deep.status === "done") {
        const partial = check.deep.result.failed.length > 0;
        void closer.see(
          apps.filter(({ code }) => !isFlagged(code)),
          partial,
        );
      }

      const findings = findingsOf(check);
      let again = false;
      for (const { code, apps: names } of findings) {
        // A display is counted at once: it is unplugged by hand, and the scan reads it directly.
        if (code !== "external_display" && !unsettled.has(code)) again = true;
        else if (report(code, names) === "confirm") again = true;
      }
      unsettled = new Set(findings.map(({ code }) => code));
      if (again) setTimeout(() => void tick(), CONFIRM_RESCAN_MS);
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

  return {
    // The candidate's Close button.
    closeApps: closer.retry,
    // Something took focus that a scan should look at now.
    check: nudge,
    stop: () => {
      stopped = true;
      closer.stop();
      clearInterval(timer);
      offStarts();
      screen.off("display-added", nudge);
    },
  };
};
