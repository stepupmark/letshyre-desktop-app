import { setTimeout as sleep } from "node:timers/promises";
import {
  planClose,
  protectedPids,
  type CloseOutcome,
  type CloseTarget,
} from "@shared/sentinel/close-plan";
import type { Platform } from "./platform/platform";

// How long to watch for a launcher bringing the app back.
const RESPAWN_WATCH_MS = 2500;
const POLL_MS = 500;

export const createCloseApp =
  (platform: Platform, ownPaths: ReadonlySet<string>) =>
  async (target: CloseTarget): Promise<CloseOutcome> => {
    const before = platform.processes();
    const shield = protectedPids(before, process.pid, ownPaths);
    const plan = planClose(target, before, shield);
    if (plan.length === 0) return "alreadyGone";

    const refused = new Set(plan.filter((pid) => !platform.terminate(pid)));

    let remaining: number[] = plan;
    for (let waited = 0; waited < RESPAWN_WATCH_MS; waited += POLL_MS) {
      await sleep(POLL_MS);
      remaining = planClose(target, platform.processes(), shield);
    }
    if (remaining.length === 0) return "closed";
    const original = new Set(plan);
    if (remaining.some((pid) => original.has(pid))) {
      return remaining.some((pid) => refused.has(pid)) ? "accessDenied" : "stillRunning";
    }
    return "respawned";
  };
