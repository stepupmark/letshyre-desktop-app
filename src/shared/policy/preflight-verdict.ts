import { categoryOf, displayName, PROCESS_CATEGORIES } from "@shared/blocklist/blocklist";
import { CHECK_IDS, type DisplayScan, type ProcessScan, type Verdict } from "./scan.schema";

export const mapDisplay = (scan: DisplayScan): Verdict => {
  if (scan.status === "indeterminate") return { id: "hdmi", status: "unverified", apps: [] };
  return {
    id: "hdmi",
    status: scan.status === "violation" ? "fail" : "pass",
    apps: [],
    displayCount: scan.count,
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

export const buildVerdicts = (display: DisplayScan, processes: ProcessScan): Verdict[] => {
  const byId = new Map([mapDisplay(display), ...mapProcesses(processes)].map((v) => [v.id, v]));
  return CHECK_IDS.flatMap((id) => byId.get(id) ?? []);
};

// The gate. Unverified blocks exactly like fail: a check that cannot answer is not a pass.
export const canProceed = (verdicts: readonly Verdict[]): boolean =>
  verdicts.length === CHECK_IDS.length && verdicts.every((verdict) => verdict.status === "pass");
