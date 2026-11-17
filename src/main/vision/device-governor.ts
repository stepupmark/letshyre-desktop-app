import { cpus, totalmem } from "node:os";
import { app } from "electron";
import {
  pickTier,
  settingsFor,
  stepDown,
  type DegradeReason,
  type DeviceTier,
  type TierSettings,
} from "@shared/vision/device-tier";
import { record } from "@main/journal/event-journal";

// Picks the device tier once and steps it down for the rest of the interview when the
// on-device watches cannot keep up. Order of sacrifice is fixed: local trigger cadence
// first; the cloud checks and the audio are never degraded.
export const createDeviceGovernor = () => {
  let base: DeviceTier | null = null;
  let current: DeviceTier | null = null;

  const measured = (): DeviceTier => {
    if (base) return base;
    const gpu = app.getGPUFeatureStatus();
    const profile = {
      cores: cpus().length,
      memoryGb: totalmem() / 1024 ** 3,
      softwareGpu: gpu.gpu_compositing !== "enabled",
    };
    base = pickTier(profile);
    record({ type: "device.tier", tier: base, ...profile });
    return base;
  };

  return {
    settings: (): TierSettings => settingsFor((current ??= measured())),

    degrade: (reason: DegradeReason): TierSettings => {
      const from = (current ??= measured());
      // Models that never loaded are not a slow device; only recorded.
      if (reason === "watchFailed") {
        record({ type: "device.watchFailed", tier: from });
        return settingsFor(from);
      }
      current = stepDown(from);
      if (current !== from) record({ type: "device.degraded", from, to: current, reason });
      return settingsFor(current);
    },

    // Each interview starts again from what the device can do.
    reset: (): void => {
      current = null;
    },
  };
};

export type DeviceGovernor = ReturnType<typeof createDeviceGovernor>;
