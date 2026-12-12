import { useMutation, useQuery } from "@tanstack/react-query";
import { CircleAlert, CircleCheck, CircleHelp, MonitorCheck } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Spinner } from "@/components/motion";
import { SectionTitle } from "@/components/section-title";
import { BITRATE_LADDER } from "@shared/recording/bitrate";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { openScreenSettingsMutation, screenAccessQuery } from "@/features/permissions";
import { Button } from "@/components/ui/button";
import { checkupMutation } from "../mutations/dashboard.mutations";

// Twice the recording's top bitrate, so answers and checks still get through beside it.
const MIN_UPLINK_MBPS = (BITRATE_LADDER[0] * 2) / 1_000_000;

type RowProps = { label: string; value: string; ok: boolean | null; fix?: ReactNode };

function Row({ label, value, ok, fix }: RowProps) {
  const Icon = ok === null ? CircleHelp : ok ? CircleCheck : CircleAlert;
  return (
    <li className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span
          className={
            ok !== false
              ? "flex items-center gap-1.5 font-medium tabular-nums"
              : "flex items-center gap-1.5 font-medium text-destructive tabular-nums"
          }
        >
          <Icon aria-hidden className="size-4" />
          {value}
        </span>
      </div>
      {fix && ok !== true && <div className="text-sm text-pretty text-muted-foreground">{fix}</div>}
    </li>
  );
}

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

  const uplink = () => {
    if (!result) return null;
    const { uplinkMbps, uplinkFailed } = result.machine;
    if (uplinkFailed) {
      return (
        <Row label={t("checkup.uplink")} value="—" ok={false} fix={t("checkup.uplinkFailed")} />
      );
    }
    if (uplinkMbps === null) {
      return <Row label={t("checkup.uplink")} value={t("checkup.notChecked")} ok={null} />;
    }
    return (
      <Row
        label={t("checkup.uplink")}
        value={t("checkup.uplinkValue", { mbps: uplinkMbps })}
        ok={uplinkMbps >= MIN_UPLINK_MBPS}
        fix={t("checkup.uplinkSlow")}
      />
    );
  };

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
      {(result || screen.data?.required || screen.isError) && (
        <ul className="flex flex-col divide-y border-t pt-3" aria-label={t("checkup.results")}>
          {result && (
            <>
              {uplink()}
              <Row
                label={t("checkup.speed")}
                value={t(`checkup.tier${result.machine.tier}`)}
                ok={result.machine.tier !== "C"}
                fix={t("checkup.tierSlow")}
              />
              <Row
                label={t("checkup.camera")}
                value={result.camera ? "—" : t("checkup.working")}
                ok={result.camera === null}
                fix={result.camera && t(result.camera)}
              />
              <Row
                label={t("checkup.microphone")}
                value={result.microphone ? "—" : t("checkup.working")}
                ok={result.microphone === null}
                fix={result.microphone && t(result.microphone)}
              />
            </>
          )}
          {(screen.data?.required || screen.isError) && (
            <Row
              label={t("perm.screenName")}
              value={
                screen.isError
                  ? t("checkup.notChecked")
                  : screen.data?.granted
                    ? t("checkup.working")
                    : t("checkup.permissionNeeded")
              }
              ok={screen.isError ? null : (screen.data?.granted ?? false)}
              fix={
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
              }
            />
          )}
        </ul>
      )}
    </section>
  );
}
