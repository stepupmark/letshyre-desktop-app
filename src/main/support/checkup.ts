import { randomBytes } from "node:crypto";
import { statfs } from "node:fs/promises";
import { app } from "electron";
import { UNSUPPORTED, type ContractApi } from "@main/api/contract.api";
import { record } from "@main/journal/event-journal";
import type { DeviceGovernor } from "@main/vision/device-governor";

// About two seconds of recording at the normal bitrate.
const PROBE_BYTES = 1024 ** 2;

export type Checkup = { uplinkMbps: number | null; uplinkFailed: boolean; tier: "A" | "B" | "C" };

// "Check my computer" on the dashboard: the upload speed the recording will get, and the
// device tier the camera checks will run at. Camera and microphone are tested on the page.
export const runCheckup = async (
  contract: ContractApi,
  governor: DeviceGovernor,
): Promise<Checkup> => {
  const { tier } = governor.settings();
  let uplinkMbps: number | null = null;
  let uplinkFailed = false;
  try {
    const result = await contract.uplinkTest(randomBytes(PROBE_BYTES));
    if (result !== UNSUPPORTED) uplinkMbps = Math.round(result * 10) / 10;
  } catch {
    uplinkFailed = true;
  }
  record({ type: "support.checkup", tier, uplinkMbps, uplinkFailed });
  return { uplinkMbps, uplinkFailed, tier };
};

// Recording chunks, evidence and the journal all live under userData.
export const freeMegabytes = async (): Promise<number | null> => {
  try {
    const stats = await statfs(app.getPath("userData"));
    return Math.floor((stats.bavail * stats.bsize) / 1024 ** 2);
  } catch {
    return null;
  }
};
