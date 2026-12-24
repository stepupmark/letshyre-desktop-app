import { useQuery } from "@tanstack/react-query";
import { BatteryLow, HardDrive, Webcam } from "lucide-react";
import { useTranslation } from "react-i18next";
import { IconTile } from "@/components/icon-tile";
import { Panel } from "@/components/panel";
import { diskState, gigabytes, powerState, readinessQuery } from "@/features/readiness";

// Advice only: nothing here stops the candidate going on.
export function AdvicePanel({ virtualCameras }: { virtualCameras: readonly string[] }) {
  const { t } = useTranslation();
  // Plugging in the charger or freeing space should clear its row without a rescan.
  const { data } = useQuery({
    ...readinessQuery(),
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: 30_000,
  });
  const power = data && powerState(data.battery);
  const rows = [
    ...(data?.battery && (power === "warn" || power === "bad")
      ? [
          {
            icon: BatteryLow,
            title: t("preflightResults.noticeBattery", {
              percent: Math.round(data.battery.level * 100),
            }),
            note: t("preflightResults.noticeBatteryHint"),
          },
        ]
      : []),
    ...(data && data.freeMegabytes !== null && diskState(data.freeMegabytes) === "bad"
      ? [
          {
            icon: HardDrive,
            title: t("preflightResults.noticeDisk", { gb: gigabytes(data.freeMegabytes) }),
            note: t("preflightResults.noticeDiskHint"),
          },
        ]
      : []),
    ...virtualCameras.map((name) => ({
      icon: Webcam,
      title: t("preflightResults.noticeVirtualCamera", { name }),
      note: t("preflightResults.noticeVirtualCameraHint"),
    })),
  ];
  if (rows.length === 0) return null;
  return (
    <Panel>
      <ul>
        {rows.map(({ icon, title, note }) => (
          <li
            key={title}
            className="flex min-h-18 items-center gap-4 border-t px-6 py-3 first:border-t-0"
          >
            <IconTile icon={icon} />
            <div className="min-w-0">
              <p className="font-medium">{title}</p>
              <p className="text-sm text-muted-foreground">{note}</p>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
