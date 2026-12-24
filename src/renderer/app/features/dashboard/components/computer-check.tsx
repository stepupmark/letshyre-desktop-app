import { useMutation, useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Spinner } from "@/components/motion";
import { Panel, PanelHeader } from "@/components/panel";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { screenAccessQuery } from "@/features/permissions";
import type { Check, CheckStatus } from "../lib/check";
import { machineChecks } from "../lib/machine-checks";
import { checkupMutation } from "../mutations/dashboard.mutations";
import { CheckRow } from "./check-row";
import { ScreenFix } from "./screen-fix";

const RANK: CheckStatus[] = ["good", "unknown", "warn", "bad"];
const rank = (check: Check) => RANK.indexOf(check.status);

const WAITING = ["camera", "microphone", "uplink", "speed", "disk"] as const;

export function ComputerCheck() {
  const { t } = useTranslation();
  const titleId = useId();
  const check = useMutation(checkupMutation());
  const screen = useQuery({ ...screenAccessQuery(), enabled: false });
  const result = check.data;
  const checking = check.isPending || screen.isFetching;
  const run = () => {
    check.mutate();
    void screen.refetch();
  };

  const screenCheck: Check = {
    id: "screen",
    label: t("perm.screenName"),
    value: screen.isError
      ? t("checkup.notMeasured")
      : screen.data?.granted
        ? t("checkup.working")
        : t("checkup.permissionNeeded"),
    status: screen.isError ? "unknown" : screen.data?.granted ? "good" : "bad",
    fix: <ScreenFix />,
  };

  // Problems first; the sort keeps the order within each status.
  const checks = [
    ...(result ? machineChecks(t, result) : []),
    ...(screen.data?.required || screen.isError ? [screenCheck] : []),
  ].toSorted((a, b) => rank(b) - rank(a));
  const issues = checks.filter((each) => each.status === "warn" || each.status === "bad").length;
  const unknown = checks.filter((each) => each.status === "unknown").length;
  const waiting: Check[] = WAITING.map((id) => ({
    id,
    label: t(`checkup.${id}`),
    value: "",
    status: "unknown",
  }));

  return (
    <Panel aria-labelledby={titleId} aria-busy={checking}>
      <PanelHeader titleId={titleId} title={t("checkup.title")}>
        <Button variant="outline" className="h-8.5 px-3" disabled={checking} onClick={run}>
          {checking ? <Spinner show /> : result && <RefreshCw aria-hidden />}
          {checking ? t("checkup.running") : result ? t("checkup.again") : t("checkup.run")}
        </Button>
      </PanelHeader>
      <p role="status" className="sr-only">
        {result &&
          !checking &&
          (issues > 0
            ? t("checkup.summaryIssues", { count: issues })
            : unknown > 0
              ? t("checkup.summaryUnknown", { count: unknown })
              : t("checkup.summaryReady"))}
      </p>
      {check.isError && (
        <Alert variant="destructive" className="mx-6 mt-4 w-auto">
          <AlertDescription>{t("checkup.failed")}</AlertDescription>
        </Alert>
      )}
      <ul aria-label={t("checkup.results")} className="px-6 py-2.5">
        {(checks.length > 0 ? checks : waiting).map((each) => (
          <CheckRow key={each.id} {...each} />
        ))}
      </ul>
    </Panel>
  );
}
