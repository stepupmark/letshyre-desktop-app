import type { TFunction } from "i18next";
import { diskState, gigabytes, powerState, type Readiness } from "@/features/readiness";
import type { Check } from "./check";

export const readinessChecks = (t: TFunction, { battery, freeMegabytes }: Readiness): Check[] => {
  const power = powerState(battery);
  const disk = diskState(freeMegabytes);
  return [
    {
      id: "power",
      label: t("checkup.power"),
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
      value:
        freeMegabytes === null
          ? t("checkup.notMeasured")
          : t("checkup.diskFree", { gb: gigabytes(freeMegabytes) }),
      status: disk ?? "unknown",
      fix: t("checkup.diskFix"),
    },
  ];
};
