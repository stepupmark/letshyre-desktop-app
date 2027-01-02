import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Panel } from "@/components/panel";
import { SectionTitle } from "@/components/section-title";
import { Button } from "@/components/ui/button";
import type { AppIssue, Issues } from "../lib/build-issues";
import type { RowState } from "../hooks/use-close-apps";
import { ConfirmClose } from "./confirm-close";
import { IssueList } from "./issue-list";

type IssuePanelsProps = {
  issues: Issues;
  rows: Record<string, RowState>;
  disabled: boolean;
  onClose: (apps: readonly AppIssue[]) => void;
};

function GroupTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="flex min-h-14 items-center justify-between gap-4 border-b px-6 py-2 not-first:border-t short:min-h-12 short:py-1.5">
      <SectionTitle size="label">{title}</SectionTitle>
      {children}
    </header>
  );
}

export function IssuePanels({ issues, rows, disabled, onClose }: IssuePanelsProps) {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState<readonly AppIssue[]>([]);
  const { apps, manual, unverified } = issues;
  const open = apps.filter((app) => !rows[app.key]);

  return (
    <>
      <Panel>
        {apps.length > 0 && (
          <GroupTitle title={t("preflight.closeThese", { count: apps.length })}>
            {apps.length > 1 && (
              <Button
                className="h-8.5 px-3.5"
                disabled={disabled || open.length === 0}
                onClick={() => setConfirming(open)}
              >
                {t("preflight.closeCount", { count: open.length })}
              </Button>
            )}
          </GroupTitle>
        )}
        {apps.length > 0 && (
          <IssueList
            apps={apps}
            rows={rows}
            disabled={disabled}
            onClose={(app) => setConfirming([app])}
          />
        )}
        {manual.length > 0 && (
          <>
            <GroupTitle title={t("preflight.fixYourself", { count: manual.length })} />
            <IssueList manual={manual} />
          </>
        )}
        {unverified.length > 0 && (
          <>
            <GroupTitle title={t("preflight.notFinished")} />
            <IssueList unverified={unverified} />
          </>
        )}
      </Panel>
      <ConfirmClose
        apps={confirming}
        onCancel={() => setConfirming([])}
        onConfirm={() => {
          onClose(confirming);
          setConfirming([]);
        }}
      />
    </>
  );
}
