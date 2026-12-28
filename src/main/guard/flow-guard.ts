import {
  classifyTick,
  GUARD_INTERVAL_MS,
  initialGuard,
  nextGuard,
  type GuardMachine,
  type GuardState,
} from "@shared/policy/guard-machine";
import { isSuspiciousStart } from "@shared/sentinel/deep-rules";
import type { SessionStep } from "@shared/session/session-machine";
import { record } from "@main/journal/event-journal";
import { logger } from "@main/platform/logger";
import { scanMachine } from "@main/scanners/scanners";
import { onProcessStarted } from "@main/sentinel/sentinel-client";
import { updateEvidence } from "@main/setup/setup-evidence";
import { broadcast } from "@main/windows/window-registry";

// The steps after the security check, where the machine keeps being watched.
export const GUARDED_STEPS: readonly SessionStep[] = ["permissions", "identity", "role", "rules"];

let machine: GuardMachine = initialGuard;
let timer: NodeJS.Timeout | null = null;
let running = false;
let generation = 0;
let latestScan = 0;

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

const tick = async (door: boolean): Promise<GuardState["status"]> => {
  const run = generation;
  const sequence = ++latestScan;
  const check = await scanMachine();
  if (run !== generation) return "unverified";

  const result = classifyTick(check);
  if (check.deep.status === "indeterminate") {
    result.unanswered = [{ check: "deep", apps: [] }];
  }
  const next = nextGuard(machine, result, door);
  if (sequence === latestScan) apply(next);
  // A superseded door check must not advance the candidate.
  return sequence === latestScan ? next.status : "unverified";
};

let nudging = false;
let door: Promise<GuardState["status"]> | null = null;

// A blocked app that just started is checked now rather than on the next tick.
onProcessStarted((name) => {
  if (!running || door || nudging || !isSuspiciousStart(name)) return;
  nudging = true;
  void tick(false).finally(() => {
    nudging = false;
  });
});

const loop = async (): Promise<void> => {
  if (!running) return;
  const run = generation;
  try {
    if (!door) await tick(false);
  } catch (error) {
    logger.warn("guard scan failed", error);
  } finally {
    if (running && run === generation) timer = setTimeout(() => void loop(), GUARD_INTERVAL_MS);
  }
};

export const getGuard = (): GuardState => toPublic(machine);

export const startGuard = (): void => {
  if (running) return;
  running = true;
  void loop();
};

export const stopGuard = (): void => {
  running = false;
  generation += 1;
  if (timer) clearTimeout(timer);
  timer = null;
  apply(initialGuard);
};

// A fresh check right before a step change. A scan that misses the deadline blocks.
export const doorCheck = (): Promise<GuardState["status"]> => {
  // Two at once share one scan; the second would make the first look out of date.
  door ??= tick(true).finally(() => {
    door = null;
  });
  return door;
};
