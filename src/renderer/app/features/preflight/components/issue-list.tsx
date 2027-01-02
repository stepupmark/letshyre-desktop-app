import { CircleHelp, MonitorX, type LucideIcon } from "lucide-react";
import { AnimatePresence } from "motion/react";
import { useTranslation } from "react-i18next";
import type { Verdict } from "@shared/policy/scan.schema";
import type { AppIssue, ManualIssue } from "../lib/build-issues";
import { CHECK_COPY, SHOWN_CHECKS } from "../lib/check-copy";
import { manualText, unverifiedText } from "../lib/issue-copy";
import { THREAT_ICONS } from "../lib/threat-copy";
import type { RowState } from "../hooks/use-close-apps";
import { AppRow, IssueRow } from "./issue-rows";

const iconOf = (issue: ManualIssue) =>
  issue.kind === "display"
    ? MonitorX
    : issue.kind === "threat"
      ? THREAT_ICONS[issue.threat.type]
      : (SHOWN_CHECKS.find(({ id }) => id === issue.verdict.id)?.icon ?? CircleHelp);

function ManualIcon({ icon: Icon }: { icon: LucideIcon }) {
  return <Icon aria-hidden strokeWidth={1.75} />;
}

type IssueListProps = {
  apps?: readonly AppIssue[];
  manual?: readonly ManualIssue[];
  unverified?: readonly Verdict[];
  rows?: Record<string, RowState>;
  disabled?: boolean;
  onClose?: (app: AppIssue) => void;
};

export function IssueList({
  apps = [],
  manual = [],
  unverified = [],
  rows = {},
  disabled = false,
  onClose,
}: IssueListProps) {
  const { t } = useTranslation();
  return (
    <ul>
      <AnimatePresence initial={false}>
        {apps.map((app) => (
          <AppRow
            key={app.key}
            app={app}
            state={rows[app.key]}
            disabled={disabled}
            onClose={() => onClose?.(app)}
          />
        ))}
        {manual.map((issue) => (
          <IssueRow
            key={issue.key}
            icon={<ManualIcon icon={iconOf(issue)} />}
            {...manualText(t, issue)}
          />
        ))}
        {unverified.map((verdict) => (
          <IssueRow
            key={`unverified:${verdict.id}`}
            icon={<CircleHelp aria-hidden strokeWidth={1.75} className="text-warning" />}
            title={t(CHECK_COPY[verdict.id].title)}
            detail={unverifiedText(t, verdict)}
          />
        ))}
      </AnimatePresence>
    </ul>
  );
}
