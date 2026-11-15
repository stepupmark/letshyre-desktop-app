import { z } from "zod";
import { threatSchema } from "@shared/sentinel/threat.schema";
import { buildVerdicts } from "./preflight-verdict";
import { blockedAppSchema, CHECK_IDS, type MachineCheck } from "./scan.schema";

export const GUARD_INTERVAL_MS = 2000;
// Ticks in a row before a block lifts, and before silent probes block.
export const GUARD_CLEAR_TICKS = 2;
export const GUARD_UNVERIFIED_TICKS = 3;

export const guardIssueSchema = z.strictObject({
  check: z.enum(CHECK_IDS),
  apps: z.array(blockedAppSchema),
  displayCount: z.number().optional(),
  threats: z.array(threatSchema).optional(),
});

export type GuardIssue = z.infer<typeof guardIssueSchema>;

export const guardStateSchema = z.strictObject({
  status: z.enum(["clear", "blocked", "unverified"]),
  issues: z.array(guardIssueSchema),
});

export type GuardState = z.infer<typeof guardStateSchema>;

export type GuardMachine = GuardState & { cleanStreak: number; unansweredStreak: number };

export type GuardTick = { dirty: GuardIssue[]; unanswered: GuardIssue[] };

export const initialGuard: GuardMachine = {
  status: "clear",
  issues: [],
  cleanStreak: 0,
  unansweredStreak: 0,
};

export const classifyTick = (check: MachineCheck): GuardTick => {
  const tick: GuardTick = { dirty: [], unanswered: [] };
  for (const verdict of buildVerdicts(check)) {
    const issue: GuardIssue = {
      check: verdict.id,
      apps: verdict.apps,
      ...(verdict.displayCount === undefined ? {} : { displayCount: verdict.displayCount }),
      ...(verdict.threats ? { threats: verdict.threats } : {}),
    };
    if (verdict.status === "fail") tick.dirty.push(issue);
    if (verdict.status === "unverified") tick.unanswered.push(issue);
  }
  return tick;
};

// A violation blocks at once and lifts only after GUARD_CLEAR_TICKS clean ticks. A probe
// that cannot answer blocks after GUARD_UNVERIFIED_TICKS in a row, or at once on a door check.
export const nextGuard = (prev: GuardMachine, tick: GuardTick, door = false): GuardMachine => {
  const unansweredStreak = tick.unanswered.length > 0 ? prev.unansweredStreak + 1 : 0;
  if (tick.dirty.length > 0) {
    return { status: "blocked", issues: tick.dirty, cleanStreak: 0, unansweredStreak };
  }
  if (tick.unanswered.length > 0) {
    if (door || prev.status === "unverified" || unansweredStreak >= GUARD_UNVERIFIED_TICKS) {
      return { status: "unverified", issues: tick.unanswered, cleanStreak: 0, unansweredStreak };
    }
    return { ...prev, cleanStreak: 0, unansweredStreak };
  }
  const cleanStreak = prev.cleanStreak + 1;
  if (prev.status === "clear" || cleanStreak >= GUARD_CLEAR_TICKS) {
    return { status: "clear", issues: [], cleanStreak, unansweredStreak: 0 };
  }
  return { ...prev, cleanStreak, unansweredStreak: 0 };
};
