import { useMutation } from "@tanstack/react-query";
import { CircleCheck, LoaderCircle, RefreshCw } from "lucide-react";
import { useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { SetupAction, SetupContinue, SetupStep, useAdvance } from "@/features/setup";
import { cn } from "@/lib/cn";
import { runPreflightMutation } from "../mutations/preflight.mutations";
import { useCloseApps } from "../hooks/use-close-apps";
import { buildIssues } from "../lib/build-issues";
import { AdvicePanel } from "./advice-panel";
import { CheckSummary, ClearChecks, WaitingChecks } from "./check-list";
import { IssuePanels } from "./issue-panels";

// Coming back to the window usually means they quit something, so check again.
const FOCUS_RESCAN_AFTER_MS = 4000;

export function SecurityScreen() {
  const { t } = useTranslation();
  const scan = useMutation(runPreflightMutation());
  const { advance, refusalKey, isPending: isAdvancing } = useAdvance("permissions");
  const { mutate: rescan } = scan;

  useEffect(() => rescan(), [rescan]);

  // A failed rescan clears nothing the candidate still has to fix.
  const result = scan.data;
  const issues = useMemo(() => buildIssues(result?.verdicts ?? []), [result]);
  const closer = useCloseApps(result, () => rescan());

  const isBusy = scan.isPending || closer.isClosing;
  const isBlocked = Boolean(result && !result.canProceed);
  useEffect(() => {
    if (!isBlocked || isBusy) return undefined;
    const onFocus = () => {
      if (Date.now() - scan.submittedAt > FOCUS_RESCAN_AFTER_MS) rescan();
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [isBlocked, isBusy, rescan, scan.submittedAt]);

  const apps = issues.apps.filter((app) => !closer.isClosed(app.key)).length;
  const toFix = apps + issues.manual.length;
  const unverified = issues.unverified.length;
  const [title, lead] = scan.isError
    ? [t("preflight.titleFailed"), t("preflight.sub")]
    : !result
      ? [t("preflight.titleChecking"), t("preflight.firstRunHint")]
      : result.canProceed
        ? [t("preflight.titleClear"), t("preflight.leadClear")]
        : issues.manual.length > 0
          ? [t("preflight.titleFix", { count: toFix }), t("preflight.sub")]
          : apps > 0
            ? [t("preflight.titleClose", { count: apps }), t("preflight.sub")]
            : unverified > 0
              ? [
                  t("preflight.titleUnverified", { count: unverified }),
                  t("preflight.leadUnverified", { count: unverified }),
                ]
              : [t("preflight.titleChecking"), t("preflight.sub")];

  const busyText = closer.isClosing
    ? t("preflightResults.closingApps")
    : t(result ? "preflightResults.checkingAgain" : "preflight.runningDiagnostics");
  const status = isBusy ? (
    <>
      <LoaderCircle aria-hidden className="size-4 animate-spin text-primary" />
      {busyText}
    </>
  ) : scan.isError ? (
    t("preflightResults.unknownError")
  ) : result?.canProceed ? (
    <>
      <CircleCheck aria-hidden className="size-4.5" />
      {t("preflight.allClear", { total: result.verdicts.length })}
    </>
  ) : (
    t("preflightIssues.focusHint")
  );

  return (
    <SetupStep
      title={title}
      lead={lead}
      busy={isBusy || isAdvancing}
      error={refusalKey && t(refusalKey)}
      aside={
        (result || scan.isError) && (
          <SetupAction variant="outline" disabled={isBusy} onClick={() => rescan()}>
            <RefreshCw aria-hidden className="text-muted-foreground" />
            {t("preflight.rescan")}
          </SetupAction>
        )
      }
      statusTone={
        isBusy ? "muted" : scan.isError ? "error" : result?.canProceed ? "success" : "muted"
      }
      status={status}
      actions={
        <SetupContinue
          pending={isAdvancing}
          disabled={!result?.canProceed || isBusy}
          onClick={() => advance(() => rescan())}
        />
      }
    >
      {result ? (
        <div className={cn("transition-opacity", scan.isPending && "opacity-60")}>
          {result.canProceed ? (
            <div className="flex flex-col gap-4">
              <ClearChecks />
              <AdvicePanel virtualCameras={issues.notices} />
            </div>
          ) : (
            <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_14.5rem] lg:grid-cols-[minmax(0,1fr)_16.5rem] cramped:grid-cols-1">
              <IssuePanels
                issues={issues}
                rows={closer.rows}
                disabled={isBusy}
                onClose={closer.close}
              />
              <CheckSummary verdicts={result.verdicts} />
            </div>
          )}
        </div>
      ) : (
        !scan.isError && <WaitingChecks />
      )}
    </SetupStep>
  );
}
