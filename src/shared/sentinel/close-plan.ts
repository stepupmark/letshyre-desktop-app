import { z } from "zod";
import { ALL_BLOCKED } from "@shared/blocklist/blocklist";
import { companionScope, companionsOf } from "@shared/blocklist/companions";
import type { ProcessInfo } from "./deep-rules";

const BLOCKED = new Set(ALL_BLOCKED);

export const blockedImageSchema = z.string().refine((name) => BLOCKED.has(name), "notBlocked");

export const closeTargetSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("app"), process: blockedImageSchema }),
  z.strictObject({ kind: z.literal("pid"), pid: z.number().int().positive() }),
]);

export type CloseTarget = z.infer<typeof closeTargetSchema>;

export const CLOSE_OUTCOMES = [
  "closed",
  "alreadyGone",
  "respawned",
  "accessDenied",
  "stillRunning",
] as const;

export const closeOutcomeSchema = z.enum(CLOSE_OUTCOMES);

export type CloseOutcome = z.infer<typeof closeOutcomeSchema>;

const lower = (text: string | null): string => (text ?? "").toLowerCase();

// Walks children breadth-first, never stepping into a process in `skip`.
const descendants = (
  procs: readonly ProcessInfo[],
  roots: Iterable<number>,
  skip: ReadonlySet<number> = new Set(),
): number[] => {
  const found: number[] = [];
  const queue = [...roots];
  const seen = new Set(queue);
  while (queue.length > 0) {
    const parent = queue.shift();
    for (const proc of procs) {
      if (proc.ppid !== parent || seen.has(proc.pid) || skip.has(proc.pid)) continue;
      seen.add(proc.pid);
      found.push(proc.pid);
      queue.push(proc.pid);
    }
  }
  return found;
};

// Our own process, its ancestors and descendants, and anything running our executable.
export const protectedPids = (
  procs: readonly ProcessInfo[],
  ownPid: number,
  ownPaths: ReadonlySet<string>,
): Set<number> => {
  const byPid = new Map(procs.map((proc) => [proc.pid, proc]));
  const result = new Set(procs.filter((p) => ownPaths.has(lower(p.path))).map((p) => p.pid));
  // Windows can hand a dead parent's PID to a new process, so the walk stops on a repeat.
  const ancestors = new Set<number>();
  for (let pid: number | undefined = ownPid; pid && !ancestors.has(pid);) {
    ancestors.add(pid);
    pid = byPid.get(pid)?.ppid;
  }
  for (const pid of [...ancestors, ...descendants(procs, [ownPid, ...result])]) result.add(pid);
  return result;
};

// Whether a process with this image name belongs to the blocked app, before any path scope.
export const startsApp = (image: string, name: string): boolean => {
  const lowered = name.toLowerCase();
  return lowered === image || companionsOf(image).includes(lowered);
};

// A PID is closed only while it still runs the program the scan saw; Windows reuses PIDs.
const targetsOf = (
  target: CloseTarget,
  procs: readonly ProcessInfo[],
  scannedName?: string,
): ProcessInfo[] => {
  if (target.kind === "pid")
    return procs.filter(
      (proc) => proc.pid === target.pid && !!scannedName && lower(proc.name) === scannedName,
    );
  return procs.filter((proc) => {
    const name = lower(proc.name);
    if (name === target.process) return true;
    if (!companionsOf(target.process).includes(name)) return false;
    const scope = companionScope(target.process, name);
    if (scope === false) return false;
    return scope === null || lower(proc.path).includes(scope);
  });
};

// PIDs to freeze and terminate, parents before children, so a supervisor is stopped before it
// can see a child die and start itself again. Protected processes are never included, nor is
// anything reached only through one.
export const planClose = (
  target: CloseTarget,
  procs: readonly ProcessInfo[],
  shielded: ReadonlySet<number>,
  scannedName?: string,
): number[] => {
  const roots = targetsOf(target, procs, scannedName)
    .map((proc) => proc.pid)
    .filter((pid) => !shielded.has(pid));
  const tree = new Set([...roots, ...descendants(procs, roots, shielded)]);
  const parentOf = new Map(procs.map((proc) => [proc.pid, proc.ppid]));
  const depth = (pid: number): number => {
    const seen = new Set<number>();
    let parent = parentOf.get(pid);
    while (parent !== undefined && tree.has(parent) && !seen.has(parent)) {
      seen.add(parent);
      parent = parentOf.get(parent);
    }
    return seen.size;
  };
  return [...tree].toSorted((a, b) => depth(a) - depth(b));
};
