import { useMutation, useQuery } from "@tanstack/react-query";
import { MonitorCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Spinner } from "@/components/motion";
import { SectionTitle } from "@/components/section-title";
import { BITRATE_LADDER } from "@shared/recording/bitrate";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  type MediaErrorKey,
  openScreenSettingsMutation,
  screenAccessQuery,
} from "@/features/permissions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { runCheckup } from "../services/dashboard.service";
import { checkupMutation } from "../mutations/dashboard.mutations";
import { type Check, CheckupRow } from "./checkup-row";
import { readinessChecks } from "./readiness-checks";

// Twice the recording's top bitrate, so answers and checks still get through beside it.
const MIN_UPLINK_MBPS = (BITRATE_LADDER[0] * 2) / 1_000_000;

type Result = Awaited<ReturnType<typeof runCheckup>>;

export function CheckupCard() {
  const { t } = useTranslation();
  const check = useMutation(checkupMutation());
  const screen = useQuery({ ...screenAccessQuery(), enabled: false });
  const openSettings = useMutation(openScreenSettingsMutation());
  const result = check.data;
  const checking = check.isPending || screen.isFetching;
  const run = () => {
    check.mutate();
    void screen.refetch();
  };

  const machineChecks = ({ machine, camera, microphone, readiness }: Result): Check[] => {
    const { uplinkMbps, uplinkFailed, tier } = machine;
    const device = (id: string, label: string, error: MediaErrorKey | null): Check => ({
      id,
      label,
      detail: t("checkup.deviceDetail"),
      value: error ? t("checkup.notWorking") : t("checkup.working"),
      status: error ? "bad" : "good",
      fix: error && t(error),
    });
    // Hidden while the server has no speed test, rather than shown as unknown.
    const uplink: Check[] =
      uplinkMbps === null && !uplinkFailed
        ? []
        : [
            {
              id: "uplink",
              label: t("checkup.uplink"),
              detail: t("checkup.uplinkDetail", { mbps: MIN_UPLINK_MBPS }),
              ...(uplinkMbps === null
                ? { value: t("checkup.offline"), status: "bad", fix: t("checkup.uplinkFailed") }
                : {
                    value: t("checkup.uplinkValue", { mbps: uplinkMbps }),
                    status: uplinkMbps >= MIN_UPLINK_MBPS ? "good" : "bad",
                    fix: t("checkup.uplinkSlow"),
                  }),
            },
          ];
    return [
      ...uplink,
      {
        id: "speed",
        label: t("checkup.speed"),
        detail: t("checkup.speedDetail"),
        value: t(`checkup.tier${tier}`),
        status: tier === "C" ? "warn" : "good",
        fix: t("checkup.tierSlow"),
      },
      ...readinessChecks(t, readiness),
      device("camera", t("checkup.camera"), camera),
      device("microphone", t("checkup.microphone"), microphone),
    ];
  };

  const screenCheck = (): Check => ({
    id: "screen",
    label: t("perm.screenName"),
    detail: t("perm.screenDesc"),
    value: screen.isError
      ? t("checkup.notMeasured")
      : screen.data?.granted
        ? t("checkup.working")
        : t("checkup.permissionNeeded"),
    status: screen.isError ? "unknown" : screen.data?.granted ? "good" : "bad",
    fix: (
      <div className="flex flex-col gap-2">
        <p>{t(screen.isError ? "perm.screenCheckFailed" : "perm.screenRestart")}</p>
        <div className="flex flex-wrap gap-2">
          {!screen.isError && (
            <Button
              size="sm"
              disabled={openSettings.isPending}
              onClick={() => openSettings.mutate()}
            >
              {t("perm.screenOpenSettings")}
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            disabled={screen.isFetching}
            onClick={() => void screen.refetch()}
          >
            {t("perm.screenCheckAgain")}
          </Button>
        </div>
        {openSettings.isError && <p role="alert">{t("checkup.screenSettingsFailed")}</p>}
      </div>
    ),
  });

  const checks = [
    ...(result ? machineChecks(result) : []),
    ...(screen.data?.required || screen.isError ? [screenCheck()] : []),
  ];
  const issues = checks.filter((each) => each.status === "warn" || each.status === "bad").length;
  const unknown = checks.filter((each) => each.status === "unknown").length;

  return (
    <section className="flex flex-col gap-4 border-t px-5 py-4" aria-busy={checking}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <MonitorCheck aria-hidden className="size-5 shrink-0 text-primary" />
        <div className="flex min-w-44 flex-1 flex-col gap-1">
          <SectionTitle size="label">{t("checkup.title")}</SectionTitle>
          <p className="text-sm text-pretty text-muted-foreground">{t("checkup.sub")}</p>
        </div>
        <Button variant="outline" disabled={checking} onClick={run}>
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
        <div className="flex flex-col gap-3 border-t pt-3">
          {result && !checking && (
            <p
              role="status"
              className={cn(
                "text-sm font-medium",
                issues > 0 ? "text-warning" : unknown > 0 ? "text-foreground" : "text-success",
              )}
            >
              {issues > 0
                ? t("checkup.summaryIssues", { count: issues })
                : unknown > 0
                  ? t("checkup.summaryUnknown", { count: unknown })
                  : t("checkup.summaryReady")}
            </p>
          )}
          <ul className="flex flex-col divide-y" aria-label={t("checkup.results")}>
            {checks.map((each) => (
              <CheckupRow key={each.id} {...each} />
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
