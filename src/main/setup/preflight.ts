import { IpcError } from "@shared/ipc/result";
import { getSession } from "@main/session/session-store";
import { buildVerdicts, canProceed } from "@shared/policy/preflight-verdict";
import type { PreflightResult } from "@shared/policy/scan.schema";
import { record } from "@main/journal/event-journal";
import { scanMachine } from "@main/scanners/scanners";
import { updateEvidence } from "./setup-evidence";

export const runPreflight = async (): Promise<PreflightResult> => {
  const current = getSession();
  const scan = await scanMachine();
  const verdicts = buildVerdicts(scan).filter(
    (verdict) =>
      scan.deep.status !== "indeterminate" ||
      verdict.status !== "unverified" ||
      verdict.id === "deep",
  );
  if (getSession() !== current) throw new IpcError("WRONG_STATE");
  const passed = canProceed(verdicts);
  updateEvidence({ preflightPassedAt: passed ? Date.now() : null });
  record({
    type: "preflight.ran",
    passed,
    failing: verdicts.filter((v) => v.status !== "pass").map((v) => v.id),
  });
  return { verdicts, canProceed: passed };
};
