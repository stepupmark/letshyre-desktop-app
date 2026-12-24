import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Panel, PanelHeader } from "@/components/panel";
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

export function IssuePanels({ issues, rows, disabled, onClose }: IssuePanelsProps) {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState<readonly AppIssue[]>([]);
  const { apps, manual, unverified } = issues;
  const open = apps.filter((app) => !rows[app.key]);

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {apps.length > 0 && (
        <Panel>
          <PanelHeader title={t("preflight.openNow")}>
            {apps.length > 1 && (
              <Button
                className="h-8.5 px-3.5"
                disabled={disabled || open.length === 0}
                onClick={() => setConfirming(open)}
              >
                {t("preflightResults.closeAll")}
              </Button>
            )}
          </PanelHeader>
          <IssueList
            apps={apps}
            rows={rows}
            disabled={disabled}
            onClose={(app) => setConfirming([app])}
          />
        </Panel>
      )}
      {manual.length > 0 && (
        <Panel>
          <PanelHeader title={t("preflight.fixYourself", { count: manual.length })} />
          <IssueList manual={manual} />
        </Panel>
      )}
      {unverified.length > 0 && (
        <Panel>
          <PanelHeader title={t("preflight.notFinished")} />
          <IssueList unverified={unverified} />
        </Panel>
      )}
      <ConfirmClose
        apps={confirming}
        onCancel={() => setConfirming([])}
        onConfirm={() => {
          onClose(confirming);
          setConfirming([]);
        }}
      />
    </div>
  );
}
