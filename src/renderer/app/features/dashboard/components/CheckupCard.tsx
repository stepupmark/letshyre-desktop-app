import { useMutation } from "@tanstack/react-query";
import { CircleAlert, CircleCheck, LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { BITRATE_LADDER } from "@shared/recording/bitrate";
import { Button } from "@/components/ui/button";
import { mediaErrorKey, type MediaErrorKey } from "@/features/permissions";
import { invoke } from "@/lib/ipc-client";

// Twice the recording's top bitrate, so answers and checks still get through beside it.
const MIN_UPLINK_MBPS = (BITRATE_LADDER[0] * 2) / 1_000_000;

const testDevice = async (constraints: MediaStreamConstraints): Promise<MediaErrorKey | null> => {
  try {
    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    for (const track of stream.getTracks()) track.stop();
    return null;
  } catch (error) {
    return mediaErrorKey(error);
  }
};

const runCheckup = async () => {
  const [machine, camera, microphone] = await Promise.all([
    invoke("checkup.run"),
    testDevice({ video: true }),
    testDevice({ audio: true }),
  ]);
  return { machine, camera, microphone };
};

type RowProps = { label: string; value: string; ok: boolean; fix?: ReactNode };

function Row({ label, value, ok, fix }: RowProps) {
  const Icon = ok ? CircleCheck : CircleAlert;
  return (
    <li className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span
          className={
            ok
              ? "flex items-center gap-1.5 font-medium tabular-nums"
              : "flex items-center gap-1.5 font-medium text-destructive tabular-nums"
          }
        >
          <Icon aria-hidden className="size-4" />
          {value}
        </span>
      </div>
      {!ok && fix && <p className="text-sm text-pretty text-muted-foreground">{fix}</p>}
    </li>
  );
}

// "Check my computer": upload speed, device speed, camera and microphone, each with a fix.
export function CheckupCard() {
  const { t } = useTranslation();
  const check = useMutation({ mutationKey: ["checkup"], mutationFn: runCheckup });
  const result = check.data;

  const uplink = () => {
    if (!result) return null;
    const { uplinkMbps, uplinkFailed } = result.machine;
    if (uplinkFailed) {
      return (
        <Row label={t("checkup.uplink")} value="—" ok={false} fix={t("checkup.uplinkFailed")} />
      );
    }
    if (uplinkMbps === null) {
      return <Row label={t("checkup.uplink")} value={t("checkup.uplinkUnavailable")} ok />;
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
    <section
      className="flex flex-col gap-4 rounded-xl border bg-card p-6"
      aria-busy={check.isPending}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <h2 className="font-semibold">{t("checkup.title")}</h2>
          <p className="text-sm text-pretty text-muted-foreground">{t("checkup.sub")}</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={check.isPending}
          onClick={() => check.mutate()}
        >
          {check.isPending && <LoaderCircle aria-hidden className="animate-spin" />}
          {check.isPending ? t("checkup.running") : result ? t("checkup.again") : t("checkup.run")}
        </Button>
      </div>
      {result && (
        <ul className="flex flex-col divide-y border-t pt-3" role="status">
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
        </ul>
      )}
    </section>
  );
}
