import { setTimeout as sleep } from "node:timers/promises";
import {
  planClose,
  protectedPids,
  type CloseOutcome,
  type CloseTarget,
} from "@shared/sentinel/close-plan";
import type { Platform } from "./platform/platform";

const MAX_ROUNDS = 4;
const POLL_MS = 250;
// Nothing matching for this long counts as closed.
const QUIET_MS = 1500;
// Main gives up on a close after 8 s.
const DEADLINE_MS = 6000;

export const createCloseApp = (platform: Platform, ownPaths: ReadonlySet<string>) => {
  const remainingOf = (target: CloseTarget, scannedName?: string): number[] => {
    const procs = platform.processes();
    return planClose(target, procs, protectedPids(procs, process.pid, ownPaths), scannedName);
  };

  // Freezes the whole tree before ending any of it; a process that cannot be ended is thawed.
  const freezeAndKill = (plan: readonly number[], refused: Set<number>): void => {
    const frozen = new Set(plan.filter((pid) => platform.suspend(pid)));
    try {
      for (const pid of plan) {
        if (platform.terminate(pid)) frozen.delete(pid);
        else refused.add(pid);
      }
    } finally {
      for (const pid of frozen) platform.resume(pid);
    }
  };

  // Returns what is left as soon as anything matches, or nothing after a quiet stretch.
  const watch = async (
    target: CloseTarget,
    until: number,
    scannedName?: string,
  ): Promise<number[]> => {
    for (let waited = 0; waited < QUIET_MS && Date.now() < until; waited += POLL_MS) {
      await sleep(POLL_MS);
      const left = remainingOf(target, scannedName);
      if (left.length > 0) return left;
    }
    return [];
  };

  return async (target: CloseTarget, scannedName?: string): Promise<CloseOutcome> => {
    const until = Date.now() + DEADLINE_MS;
    let plan = remainingOf(target, scannedName);
    if (plan.length === 0) return "alreadyGone";
    const original = new Set(plan);
    const refused = new Set<number>();
    for (let round = 0; round < MAX_ROUNDS && plan.length > 0 && Date.now() < until; round += 1) {
      freezeAndKill(plan, refused);
      plan = await watch(target, until, scannedName);
    }
    if (plan.length === 0) return "closed";
    if (plan.some((pid) => original.has(pid))) {
      return plan.some((pid) => refused.has(pid)) ? "accessDenied" : "stillRunning";
    }
    return "respawned";
  };
};
