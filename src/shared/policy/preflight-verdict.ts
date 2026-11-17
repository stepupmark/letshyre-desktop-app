import { categoryOf, displayName, PROCESS_CATEGORIES } from "@shared/blocklist/blocklist";
import {
  CHECK_IDS,
  type DeepScan,
  type DisplayScan,
  type MachineCheck,
  type ProcessScan,
  type Verdict,
} from "./scan.schema";

export const mapDisplay = (scan: DisplayScan): Verdict => {
  if (scan.status === "indeterminate") return { id: "hdmi", status: "unverified", apps: [] };
  return {
    id: "hdmi",
    status: scan.status === "violation" ? "fail" : "pass",
    apps: [],
    displayCount: scan.count,
    ...(scan.extra?.length ? { displayNames: scan.extra } : {}),
    ...(scan.duplicate ? { duplicate: true } : {}),
  };
};

export const mapProcesses = (scan: ProcessScan): Verdict[] =>
  PROCESS_CATEGORIES.map((id) => {
    if (scan.status === "indeterminate") return { id, status: "unverified", apps: [] };
    const found = scan.found.filter((image) => categoryOf(image) === id);
    return {
      id,
      status: found.length > 0 ? "fail" : "pass",
      apps: found.map((process) => ({ process, name: displayName(process) })),
    };
  });

// A threat fails the card even when other checks errored; errors alone leave it unverified.
export const mapDeep = (scan: DeepScan): Verdict => {
  if (scan.status === "indeterminate") return { id: "deep", status: "unverified", apps: [] };
  const { threats, notices, failed } = scan.result;
  if (threats.length > 0) return { id: "deep", status: "fail", apps: [], threats, notices };
  return { id: "deep", status: failed.length > 0 ? "unverified" : "pass", apps: [], notices };
};

export const buildVerdicts = ({ display, processes, deep }: MachineCheck): Verdict[] => {
  const all = [mapDisplay(display), ...mapProcesses(processes), mapDeep(deep)];
  const byId = new Map(all.map((verdict) => [verdict.id, verdict]));
  return CHECK_IDS.flatMap((id) => byId.get(id) ?? []);
};

// The gate. Unverified blocks exactly like fail: a check that cannot answer is not a pass.
export const canProceed = (verdicts: readonly Verdict[]): boolean =>
  verdicts.length === CHECK_IDS.length && verdicts.every((verdict) => verdict.status === "pass");
