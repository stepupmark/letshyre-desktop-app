import { useQuery } from "@tanstack/react-query";
import { BatteryLow, HardDrive } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Notice } from "@/components/notice";
import { diskState, gigabytes, powerState, readinessQuery } from "@/features/readiness";

// Advice only: neither stops the candidate going on.
export function ReadinessNotices() {
  const { t } = useTranslation();
  // Plugging in the charger or freeing space should clear the notice without a rescan.
  const { data } = useQuery({
    ...readinessQuery(),
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: 30_000,
  });
  if (!data) return null;
  const { battery, freeMegabytes } = data;
  const power = powerState(battery);
  const lowPower = battery && (power === "warn" || power === "bad");
  const lowDisk = freeMegabytes !== null && diskState(freeMegabytes) === "bad";
  if (!lowPower && !lowDisk) return null;
  return (
    <div className="mb-4 flex flex-col gap-3">
      {lowPower && (
        <Notice
          tone="warning"
          icon={BatteryLow}
          title={t("preflightResults.noticeBattery", { percent: Math.round(battery.level * 100) })}
        >
          {t("preflightResults.noticeBatteryHint")}
        </Notice>
      )}
      {lowDisk && (
        <Notice
          tone="warning"
          icon={HardDrive}
          title={t("preflightResults.noticeDisk", { gb: gigabytes(freeMegabytes) })}
        >
          {t("preflightResults.noticeDiskHint")}
        </Notice>
      )}
    </div>
  );
}
