import { z } from "zod";

// How hard the device is asked to work during the interview (plan section 6). The 5 s cloud
// check never slows down with the tier: a weak device loses trigger speed, not coverage.
export const DEVICE_TIERS = ["A", "B", "C"] as const;

export type DeviceTier = (typeof DEVICE_TIERS)[number];

export const tierSettingsSchema = z.strictObject({
  tier: z.enum(DEVICE_TIERS),
  faceWatchMs: z.number().nullable(),
  phoneWatchMs: z.number().nullable(),
  recordingFps: z.number(),
  // Width of the frames sent to the cloud checks; wider finds a phone at arm's length.
  cloudWidth: z.number(),
});

// "watchFailed": the on-device models did not load at all.
export const DEGRADE_REASONS = ["faceWatchSlow", "phoneWatchSlow", "watchFailed"] as const;

export type DegradeReason = (typeof DEGRADE_REASONS)[number];

export type TierSettings = z.infer<typeof tierSettingsSchema>;

const SETTINGS: Record<DeviceTier, TierSettings> = {
  A: { tier: "A", faceWatchMs: 300, phoneWatchMs: 1000, recordingFps: 8, cloudWidth: 960 },
  B: { tier: "B", faceWatchMs: 500, phoneWatchMs: 2000, recordingFps: 5, cloudWidth: 640 },
  C: { tier: "C", faceWatchMs: 1000, phoneWatchMs: null, recordingFps: 4, cloudWidth: 640 },
};

export type DeviceProfile = { cores: number; memoryGb: number; softwareGpu: boolean };

export const pickTier = ({ cores, memoryGb, softwareGpu }: DeviceProfile): DeviceTier => {
  if (cores >= 8 && memoryGb >= 8 && !softwareGpu) return "A";
  if (cores >= 4 && memoryGb >= 4) return "B";
  return "C";
};

export const settingsFor = (tier: DeviceTier): TierSettings => SETTINGS[tier];

// One step down; C is the floor, where only the face watch is left.
export const stepDown = (tier: DeviceTier): DeviceTier => (tier === "A" ? "B" : "C");
