import {
  classifyTick,
  GUARD_INTERVAL_MS,
  initialGuard,
  nextGuard,
  type GuardMachine,
  type GuardState,
} from "@shared/policy/guard-machine";
import { ALL_BLOCKED } from "@shared/blocklist/blocklist";
import { findAiTools } from "@shared/sentinel/deep-rules";
import type { SessionStep } from "@shared/session/session-machine";
import { record } from "@main/journal/event-journal";
import { scanMachine } from "@main/scanners/scanners";
import { onProcessStarted } from "@main/sentinel/sentinel-client";
import { updateEvidence } from "@main/setup/setup-evidence";
import { broadcast } from "@main/windows/window-registry";

// The steps after the security check, where the machine keeps being watched.
export const GUARDED_STEPS: readonly SessionStep[] = ["permissions", "identity", "role", "rules"];

const DOOR_DEADLINE_MS = 2500;

let machine: GuardMachine = initialGuard;
let timer: NodeJS.Timeout | null = null;
let running = false;

const toPublic = ({ status, issues }: GuardMachine): GuardState => ({ status, issues });

const apply = (next: GuardMachine): void => {
  const changed = JSON.stringify(toPublic(next)) !== JSON.stringify(toPublic(machine));
  if (next.status !== machine.status) {
    record({ type: "guard.status", status: next.status, checks: next.issues.map((i) => i.check) });
  }
  machine = next;
  updateEvidence({ guard: machine.status });
  if (changed) broadcast("guard.changed", toPublic(machine));
};

const tick = async (door: boolean): Promise<void> => {
  const check = await scanMachine();
  apply(nextGuard(machine, classifyTick(check), door));
};

const BLOCKED = new Set(ALL_BLOCKED);
let nudging = false;

// A blocked app that just started is checked now rather than on the next tick.
onProcessStarted((name, pid) => {
  const suspicious = BLOCKED.has(name) || findAiTools([{ pid, ppid: 0, name, path: null }]).length;
  if (!running || nudging || !suspicious) return;
  nudging = true;
  void tick(false).finally(() => {
    nudging = false;
  });
});

const loop = async (): Promise<void> => {
  if (!running) return;
  await tick(false);
  if (running) timer = setTimeout(() => void loop(), GUARD_INTERVAL_MS);
};

export const getGuard = (): GuardState => toPublic(machine);

export const startGuard = (): void => {
  if (running) return;
  running = true;
  void loop();
};

export const stopGuard = (): void => {
  running = false;
  if (timer) clearTimeout(timer);
  timer = null;
  apply(initialGuard);
};

// A fresh check right before a step change. A scan that misses the deadline blocks.
export const doorCheck = async (): Promise<GuardState["status"]> => {
  let deadline: NodeJS.Timeout | undefined;
  const late = new Promise<"late">((resolve) => {
    deadline = setTimeout(() => resolve("late"), DOOR_DEADLINE_MS);
  });
  const outcome = await Promise.race([tick(true).then(() => "done" as const), late]);
  clearTimeout(deadline);
  if (outcome === "late") {
    apply({ ...machine, status: "unverified", issues: [{ check: "hdmi", apps: [] }] });
  }
  return machine.status;
};
