import { z } from "zod";
import { PROCESS_CATEGORIES } from "@shared/blocklist/blocklist";

// "indeterminate" means the probe could not answer. It is never read as clean.
export type DisplayScan =
  { status: "clear" | "violation"; count: number } | { status: "indeterminate" };

export type ProcessScan = { status: "clear"; found: string[] } | { status: "indeterminate" };

export const CHECK_IDS = ["hdmi", ...PROCESS_CATEGORIES] as const;

export type CheckId = (typeof CHECK_IDS)[number];

export const blockedAppSchema = z.strictObject({ process: z.string(), name: z.string() });

export type BlockedApp = z.infer<typeof blockedAppSchema>;

export const verdictSchema = z.strictObject({
  id: z.enum(CHECK_IDS),
  status: z.enum(["pass", "fail", "unverified"]),
  apps: z.array(blockedAppSchema),
  displayCount: z.number().optional(),
});

export type Verdict = z.infer<typeof verdictSchema>;

export const preflightResultSchema = z.strictObject({
  verdicts: z.array(verdictSchema),
  canProceed: z.boolean(),
});

export type PreflightResult = z.infer<typeof preflightResultSchema>;
