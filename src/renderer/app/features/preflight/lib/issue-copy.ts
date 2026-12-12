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
  return t(key, { rescan: t("preflight.rescan") });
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
  const copy = CHECK_COPY[verdict.id];
  const rescan = t("preflight.rescan");
  if (issue.kind === "display") {
    const detail = verdict.duplicate
      ? t("preflightResults.hdmiDuplicate")
      : verdict.displayNames?.length
        ? t("preflightResults.hdmiNamed", { names: verdict.displayNames.join(", ") })
        : t(copy.failing, { count: verdict.displayCount ?? 0, n: 0, rescan });
    return { title: t(copy.title), detail };
  }
  return {
    title: t(copy.title),
    detail: t(copy.failing, { count: 0, n: verdict.threats?.length ?? 0, rescan }),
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
