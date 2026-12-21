import type { TFunction } from "i18next";
import {
  diskState,
  gigabytes,
  MIN_FREE_MB,
  powerState,
  type Readiness,
} from "@/features/readiness";
import type { Check } from "./checkup-row";

export const readinessChecks = (t: TFunction, { battery, freeMegabytes }: Readiness): Check[] => {
  const power = powerState(battery);
  const disk = diskState(freeMegabytes);
  return [
    {
      id: "power",
      label: t("checkup.power"),
      detail: t("checkup.powerDetail"),
      value: !battery
        ? t("checkup.notMeasured")
        : battery.charging
          ? t("checkup.powerCharging")
          : t("checkup.powerBattery", { percent: Math.round(battery.level * 100) }),
      status: power ?? "unknown",
      fix: t("checkup.powerFix"),
    },
    {
      id: "disk",
      label: t("checkup.disk"),
      detail: t("checkup.diskDetail", { gb: MIN_FREE_MB / 1024 }),
      value:
        freeMegabytes === null
          ? t("checkup.notMeasured")
          : t("checkup.diskFree", { gb: gigabytes(freeMegabytes) }),
      status: disk ?? "unknown",
      fix: t("checkup.diskFix"),
    },
  ];
};
