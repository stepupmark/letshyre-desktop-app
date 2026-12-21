import { invoke } from "@/lib/ipc-client";
import type { Battery, Readiness } from "../lib/readiness";

type WithBattery = Navigator & { getBattery: () => Promise<Battery> };

const hasBattery = (value: Navigator): value is WithBattery => "getBattery" in value;

const readBattery = async (): Promise<Battery | null> => {
  if (!hasBattery(navigator)) return null;
  try {
    const { charging, level } = await navigator.getBattery();
    return { charging, level };
  } catch {
    return null;
  }
};

export const readReadiness = async (): Promise<Readiness> => {
  const [battery, { freeMegabytes }] = await Promise.all([readBattery(), invoke("checkup.disk")]);
  return { battery, freeMegabytes };
};
