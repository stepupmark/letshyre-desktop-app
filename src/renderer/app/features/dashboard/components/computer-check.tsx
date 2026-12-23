import { useMutation, useQuery } from "@tanstack/react-query";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Spinner } from "@/components/motion";
import { RoomPlan, type PartState } from "@/components/room-plan";
import { SectionTitle } from "@/components/section-title";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { screenAccessQuery } from "@/features/permissions";
import { cn } from "@/lib/cn";
import type { Check, CheckId, CheckStatus } from "../lib/check";
import { machineChecks } from "../lib/machine-checks";
import { checkupMutation } from "../mutations/dashboard.mutations";
import { CheckRow } from "./check-row";
import { ScreenFix } from "./screen-fix";

type CheckedPart = "camera" | "microphone" | "screen" | "network" | "computer";

const PART: Record<CheckId, CheckedPart> = {
  camera: "camera",
  microphone: "microphone",
  screen: "screen",
  uplink: "network",
  speed: "computer",
  power: "computer",
  disk: "computer",
};

const STATE = { unknown: "idle", good: "passed", warn: "warning", bad: "fault" } as const;
const RANK: CheckStatus[] = ["good", "unknown", "warn", "bad"];
const rank = (check: Check) => RANK.indexOf(check.status);

const CHECKING = {
  camera: "live",
  microphone: "live",
  screen: "live",
  network: "live",
  computer: "live",
} as const;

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
    detail: t("perm.screenDesc"),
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

  // The worst check about each part is the one drawn.
  const parts: Partial<Record<CheckedPart, PartState>> = {};
  for (const each of checks) parts[PART[each.id]] ??= STATE[each.status];

  return (
    <section aria-labelledby={titleId} aria-busy={checking} className="flex flex-col gap-6">
      <RoomPlan
        parts={checking ? CHECKING : parts}
        scanning={checking}
        className="mx-auto max-w-96 short:max-w-72 cramped:hidden"
      />
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-1 basis-56 flex-col gap-1">
          <SectionTitle id={titleId}>{t("checkup.title")}</SectionTitle>
          {result && !checking ? (
            <p
              role="status"
              className={cn(
                "font-medium",
                issues > 0 ? "text-warning" : unknown > 0 ? "text-foreground" : "text-success",
              )}
            >
              {issues > 0
                ? t("checkup.summaryIssues", { count: issues })
                : unknown > 0
                  ? t("checkup.summaryUnknown", { count: unknown })
                  : t("checkup.summaryReady")}
            </p>
          ) : (
            <p className="text-muted-foreground">{t("checkup.sub")}</p>
          )}
        </div>
        <Button variant="outline" size="lg" disabled={checking} onClick={run}>
          <Spinner show={checking} />
          {checking ? t("checkup.running") : result ? t("checkup.again") : t("checkup.run")}
        </Button>
      </div>
      {check.isError && (
        <Alert variant="destructive">
          <AlertDescription>{t("checkup.failed")}</AlertDescription>
        </Alert>
      )}
      {checks.length > 0 && (
        <ul aria-label={t("checkup.results")} className="grid border-b sm:grid-cols-2 sm:gap-x-10">
          {checks.map((each) => (
            <CheckRow key={each.id} {...each} />
          ))}
        </ul>
      )}
    </section>
  );
}
