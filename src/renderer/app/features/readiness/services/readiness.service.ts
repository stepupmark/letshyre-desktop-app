import { invoke } from "@/lib/ipc-client";
import type { Battery, Readiness } from "../lib/readiness";

type BatteryManager = Battery & EventTarget;
type WithBattery = Navigator & { getBattery: () => Promise<BatteryManager> };

const hasBattery = (value: Navigator): value is WithBattery => "getBattery" in value;

export const openBattery = async (): Promise<BatteryManager | null> =>
  hasBattery(navigator) ? navigator.getBattery().catch(() => null) : null;

const readBattery = async (): Promise<Battery | null> => {
  const battery = await openBattery();
  return battery && { charging: battery.charging, level: battery.level };
};

export const readReadiness = async (): Promise<Readiness> => {
  const [battery, { freeMegabytes }] = await Promise.all([readBattery(), invoke("checkup.disk")]);
  return { battery, freeMegabytes };
};
