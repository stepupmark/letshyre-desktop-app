import { useMutation } from "@tanstack/react-query";
import { Info, LoaderCircle, RefreshCw } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { CHECK_IDS } from "@shared/policy/scan.schema";
import { SetupContinue, SetupStep, useAdvance } from "@/features/setup";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/notice";
import { cn } from "@/lib/cn";
import { duration, easeOut } from "@/lib/motion";
import { runPreflightMutation } from "../mutations/preflight.mutations";
import { useCloseApps } from "../hooks/use-close-apps";
import { buildIssues } from "../lib/build-issues";
import { IssuePanel } from "./issue-panel";
import { CheckGrid } from "./check-grid";
import { PassedChecks } from "./passed-checks";
import { ReadinessNotices } from "./readiness-notices";
import { SecurityStage } from "./security-stage";

// Coming back to the window usually means they quit something, so check again.
const FOCUS_RESCAN_AFTER_MS = 4000;

export function SecurityScreen() {
  const { t } = useTranslation();
  const scan = useMutation(runPreflightMutation());
  const { advance, refusalKey, isPending: isAdvancing } = useAdvance("permissions");
  const { mutate: rescan } = scan;

  useEffect(() => rescan(), [rescan]);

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

  const toFix = issues.apps.length + issues.manual.length;
  const allClear = toFix + issues.unverified.length === 0;
  const status = scan.isPending
    ? t(result ? "preflightResults.checkingAgain" : "preflight.runningDiagnostics")
    : scan.isError
      ? t("preflightResults.unknownError")
      : !result
        ? ""
        : result.canProceed
          ? t("preflightResults.allPassed")
          : toFix === 0
            ? t("preflightResults.someUnverified", { rescan: t("preflight.rescan") })
            : issues.manual.length === 0
              ? t("preflightIssues.closeToContinue")
              : t("preflightIssues.fixToContinue");

  return (
    <SetupStep
      title={t("preflight.title")}
      lead={t("preflight.sub")}
      stage={
        <SecurityStage
          verdicts={scan.isPending ? [] : (result?.verdicts ?? [])}
          open={issues.apps.filter((app) => !closer.isClosed(app.key))}
          scanning={scan.isPending}
        />
      }
      busy={isBusy || isAdvancing}
      error={refusalKey && t(refusalKey)}
      aside={
        result && (
          <Button variant="outline" disabled={isBusy} onClick={() => rescan()}>
            <RefreshCw aria-hidden />
            {t("preflight.rescan")}
          </Button>
        )
      }
      statusTone={scan.isError ? "error" : result?.canProceed ? "success" : "muted"}
      status={
        <>
          {scan.isPending && <LoaderCircle aria-hidden className="size-4 animate-spin" />}
          {status}
        </>
      }
      actions={
        <SetupContinue
          pending={isAdvancing}
          disabled={!result?.canProceed || isBusy}
          onClick={() => advance(() => rescan())}
        />
      }
    >
      {!result && scan.isPending && (
        <div className="flex flex-col gap-5">
          <p className="text-sm text-muted-foreground">{t("preflight.firstRunHint")}</p>
          <CheckGrid ids={CHECK_IDS} passed={false} />
        </div>
      )}

      <AnimatePresence initial={false}>
        {result && toFix + issues.unverified.length > 0 && (
          <m.div
            key="issues"
            className="overflow-hidden"
            exit={{
              opacity: 0,
              transition: { duration: duration.slow, ease: easeOut },
            }}
          >
            <IssuePanel
              heading={t("preflightIssues.needsAttention")}
              apps={issues.apps}
              manual={issues.manual}
              unverified={issues.unverified}
              rows={closer.rows}
              isClosing={closer.isClosing}
              onClose={closer.close}
              className={cn("transition-opacity", scan.isPending && "opacity-60")}
            />
          </m.div>
        )}
      </AnimatePresence>

      {isBlocked && (
        <p className="mt-3 text-sm text-muted-foreground">{t("preflightIssues.focusHint")}</p>
      )}

      {issues.notices.map((notice) => (
        <Notice
          key={notice}
          className="mt-4"
          tone="info"
          icon={Info}
          title={t("preflightResults.noticeVirtualCamera", { name: notice })}
        >
          {t("preflightResults.noticeVirtualCameraHint")}
        </Notice>
      ))}

      <ReadinessNotices />

      {result && (
        // Remounts when the last problem clears, so the list opens then.
        <PassedChecks
          key={allClear ? "clear" : "issues"}
          passed={issues.passed}
          allClear={allClear}
        />
      )}
    </SetupStep>
  );
}
