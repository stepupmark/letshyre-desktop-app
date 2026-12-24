import type { TFunction } from "i18next";
import type { ProcessCategory } from "@shared/blocklist/blocklist";
import type { Verdict } from "@shared/policy/scan.schema";
import type { CloseOutcome } from "@shared/sentinel/close-plan";
import type { ManualIssue, Reason } from "./build-issues";
import { CHECK_COPY } from "./check-copy";
import { THREAT_HINTS, THREAT_LABELS } from "./threat-copy";

const REASON_KEYS = {
  meeting: "preflightIssues.reasonMeeting",
  screen: "preflightIssues.reasonScreen",
  wireless: "preflightIssues.reasonWireless",
  browser: "preflightIssues.reasonBrowser",
  ai: "preflightIssues.reasonAi",
} as const satisfies Record<ProcessCategory, string>;

export const reasonText = (t: TFunction, reasons: readonly Reason[]): string =>
  reasons
    .map((reason) =>
      reason.kind === "check" ? t(REASON_KEYS[reason.check]) : t(THREAT_LABELS[reason.type]),
    )
    .join(" · ");

export const unverifiedText = (t: TFunction, verdict: Verdict): string => {
  const key =
    verdict.id === "hdmi"
      ? "preflightResults.hdmiUnverified"
      : verdict.id === "deep"
        ? "preflightResults.agentUnverified"
        : "preflightResults.checkUnverified";
  return t(key);
};

export const manualText = (t: TFunction, issue: ManualIssue): { title: string; detail: string } => {
  if (issue.kind === "threat") {
    const { threat } = issue;
    const hint = THREAT_HINTS[threat.type];
    const label = t(THREAT_LABELS[threat.type]);
    return {
      title: threat.name ? `${label}: ${threat.name}` : label,
      detail: hint ? t(hint) : t("preflightIssues.manualHint"),
    };
  }
  const { verdict } = issue;
  if (issue.kind === "display") {
    return {
      title: t(
        verdict.duplicate
          ? "preflightResults.hdmiDuplicateTitle"
          : "preflightResults.hdmiFailTitle",
      ),
      detail: verdict.duplicate
        ? t("preflightResults.hdmiDuplicate")
        : verdict.displayNames?.length
          ? t("preflightResults.hdmiNamed", { names: verdict.displayNames.join(", ") })
          : t("preflightResults.hdmiDetected", { count: verdict.displayCount ?? 0 }),
    };
  }
  return {
    title: t(CHECK_COPY[verdict.id].title),
    detail: t("preflightResults.problemFound", {
      count: Math.max(1, verdict.threats?.length ?? 0),
    }),
  };
};

export const outcomeText = (
  t: TFunction,
  outcome: CloseOutcome | "error",
  name: string,
): string | null => {
  const rescan = t("preflight.rescan");
  switch (outcome) {
    case "respawned":
      return t("preflightResults.killRespawnedHint", { name, rescan });
    case "accessDenied":
      return t("preflightResults.killAdminHint", { name, rescan });
    case "stillRunning":
      return t("preflightResults.killStillClosingHint", { name });
    case "error":
      return t("preflightResults.closeErrorManual", { name, rescan });
    default:
      return null;
  }
};
