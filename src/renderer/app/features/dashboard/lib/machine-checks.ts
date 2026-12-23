import type { TFunction } from "i18next";
import type { MediaErrorKey } from "@/features/permissions";
import { BITRATE_LADDER } from "@shared/recording/bitrate";
import type { Check, CheckupResult } from "./check";
import { readinessChecks } from "./readiness-checks";

// Twice the recording's top bitrate, so answers and checks still get through beside it.
const MIN_UPLINK_MBPS = (BITRATE_LADDER[0] * 2) / 1_000_000;

const uplinkCheck = (
  t: TFunction,
  { uplinkMbps, uplinkFailed }: CheckupResult["machine"],
): Check[] => {
  // Hidden while the server has no speed test, rather than shown as unknown.
  if (uplinkMbps === null && !uplinkFailed) return [];
  const base = {
    id: "uplink",
    label: t("checkup.uplink"),
    detail: t("checkup.uplinkDetail", { mbps: MIN_UPLINK_MBPS }),
  } as const;
  if (uplinkMbps === null) {
    return [
      { ...base, value: t("checkup.offline"), status: "bad", fix: t("checkup.uplinkFailed") },
    ];
  }
  return [
    {
      ...base,
      value: t("checkup.uplinkValue", { mbps: uplinkMbps }),
      status: uplinkMbps >= MIN_UPLINK_MBPS ? "good" : "bad",
      fix: t("checkup.uplinkSlow"),
    },
  ];
};

const deviceCheck = (
  t: TFunction,
  id: "camera" | "microphone",
  error: MediaErrorKey | null,
): Check => ({
  id,
  label: t(`checkup.${id}`),
  detail: t("checkup.deviceDetail"),
  value: error ? t("checkup.notWorking") : t("checkup.working"),
  status: error ? "bad" : "good",
  fix: error && t(error, { label: t(`checkup.${id}`) }),
});

export const machineChecks = (
  t: TFunction,
  { machine, camera, microphone, readiness }: CheckupResult,
): Check[] => [
  deviceCheck(t, "camera", camera),
  deviceCheck(t, "microphone", microphone),
  ...uplinkCheck(t, machine),
  {
    id: "speed",
    label: t("checkup.speed"),
    detail: t("checkup.speedDetail"),
    value: t(`checkup.tier${machine.tier}`),
    status: machine.tier === "C" ? "warn" : "good",
    fix: t("checkup.tierSlow"),
  },
  ...readinessChecks(t, readiness),
];
