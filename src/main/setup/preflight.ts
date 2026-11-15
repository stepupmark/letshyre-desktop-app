import { buildVerdicts, canProceed } from "@shared/policy/preflight-verdict";
import type { PreflightResult } from "@shared/policy/scan.schema";
import { record } from "@main/journal/event-journal";
import { scanDisplays, scanProcesses } from "@main/scanners/scanners";
import { updateEvidence } from "./setup-evidence";

export const runPreflight = async (): Promise<PreflightResult> => {
  const processes = await scanProcesses();
  const verdicts = buildVerdicts(scanDisplays(), processes);
  const passed = canProceed(verdicts);
  updateEvidence({ preflightPassedAt: passed ? Date.now() : null });
  record({
    type: "preflight.ran",
    passed,
    failing: verdicts.filter((v) => v.status !== "pass").map((v) => v.id),
  });
  return { verdicts, canProceed: passed };
};
