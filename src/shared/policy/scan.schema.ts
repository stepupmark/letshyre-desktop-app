import { z } from "zod";
import { PROCESS_CATEGORIES } from "@shared/blocklist/blocklist";
import { threatSchema, type DeepResult } from "@shared/sentinel/threat.schema";

// "indeterminate" means the probe could not answer. It is never read as clean.
// `extra` names the screens to disconnect; `duplicate` is Windows' Duplicate mode, where two
// panels show one picture and the candidate sees only one screen.
export type DisplayScan =
  | { status: "clear" | "violation"; count: number; extra?: string[]; duplicate?: boolean }
  | { status: "indeterminate" };

// `background` is the part of `found` with no visible window: helpers and updaters the
// candidate did not open.
export type ProcessScan =
  { status: "clear"; found: string[]; background?: string[] } | { status: "indeterminate" };

export type DeepScan = { status: "done"; result: DeepResult } | { status: "indeterminate" };

export type MachineCheck = { display: DisplayScan; processes: ProcessScan; deep: DeepScan };

export const CHECK_IDS = ["hdmi", ...PROCESS_CATEGORIES, "deep"] as const;

export type CheckId = (typeof CHECK_IDS)[number];

export const blockedAppSchema = z.strictObject({ process: z.string(), name: z.string() });

export type BlockedApp = z.infer<typeof blockedAppSchema>;

export const verdictSchema = z.strictObject({
  id: z.enum(CHECK_IDS),
  status: z.enum(["pass", "fail", "unverified"]),
  apps: z.array(blockedAppSchema),
  displayCount: z.number().optional(),
  displayNames: z.array(z.string().max(100)).optional(),
  duplicate: z.boolean().optional(),
  threats: z.array(threatSchema).optional(),
  notices: z.array(z.string()).optional(),
});

export type Verdict = z.infer<typeof verdictSchema>;

export const preflightResultSchema = z.strictObject({
  verdicts: z.array(verdictSchema),
  canProceed: z.boolean(),
});

export type PreflightResult = z.infer<typeof preflightResultSchema>;
