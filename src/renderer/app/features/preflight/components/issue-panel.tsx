import { CircleHelp, MonitorX, ShieldAlert } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { SectionTitle } from "@/components/section-title";
import type { Verdict } from "@shared/policy/scan.schema";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { stagger } from "@/lib/motion";
import type { AppIssue, ManualIssue } from "../lib/build-issues";
import { CHECK_COPY } from "../lib/check-copy";
import { manualText, unverifiedText } from "../lib/issue-copy";
import type { RowState } from "../hooks/use-close-apps";
import { ConfirmClose } from "./confirm-close";
import { AppRow, IssueRow } from "./issue-rows";

type IssuePanelProps = {
  apps: readonly AppIssue[];
  manual: readonly ManualIssue[];
  unverified: readonly Verdict[];
  rows: Record<string, RowState>;
  isClosing: boolean;
  onClose: (apps: readonly AppIssue[]) => void;
  heading?: string;
  className?: string;
};

export function IssuePanel({
  apps,
  manual,
  unverified,
  rows,
  isClosing,
  onClose,
  heading,
  className,
}: IssuePanelProps) {
  const { t } = useTranslation();
  const headingId = useId();
  const [confirming, setConfirming] = useState<readonly AppIssue[]>([]);
  const open = apps.filter((app) => rows[app.key]?.status !== "closing");
  const total = apps.length + manual.length + unverified.length;
  // Why a kind of app has to close is said once, on the first app of that kind.
  const explained = new Set<string>();
  const whyFor = (app: AppIssue) => {
    const reason = app.reasons.find((each) => each.kind === "check");
    if (reason?.kind !== "check" || explained.has(reason.check)) return null;
    explained.add(reason.check);
    return t(CHECK_COPY[reason.check].why);
  };

  return (
    <section
      className={cn("rounded-xl border bg-card", className)}
      aria-labelledby={heading ? headingId : undefined}
    >
      {heading && (
        <header className="flex min-h-14 items-center justify-between gap-4 border-b px-5 py-2">
          <SectionTitle id={headingId} size="label" className="flex items-baseline gap-2">
            {heading}
            <span className="font-normal text-muted-foreground tabular-nums">{total}</span>
          </SectionTitle>
          {apps.length > 1 && (
            <Button
              size="sm"
              disabled={isClosing || open.length === 0}
              onClick={() => setConfirming(open)}
            >
              {t("preflightResults.closeAll", { count: open.length })}
            </Button>
          )}
        </header>
      )}
      <m.ul
        variants={stagger(0.06)}
        initial="hidden"
        animate="shown"
        className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-4"
      >
        <AnimatePresence>
          {apps.map((app) => (
            <AppRow
              key={app.key}
              app={app}
              why={whyFor(app)}
              state={rows[app.key]}
              disabled={isClosing}
              onClose={() => setConfirming([app])}
            />
          ))}
          {manual.map((issue) => {
            const { title, detail } = manualText(t, issue);
            const icon = issue.kind === "display" ? MonitorX : ShieldAlert;
            return <IssueRow key={issue.key} icon={icon} title={title} detail={detail} />;
          })}
          {unverified.map((verdict) => (
            <IssueRow
              key={`unverified:${verdict.id}`}
              icon={CircleHelp}
              tone="muted"
              title={t(CHECK_COPY[verdict.id].title)}
              detail={unverifiedText(t, verdict)}
            />
          ))}
        </AnimatePresence>
      </m.ul>
      <ConfirmClose
        apps={confirming}
        onCancel={() => setConfirming([])}
        onConfirm={() => {
          onClose(confirming);
          setConfirming([]);
        }}
      />
    </section>
  );
}
