import { z } from "zod";

export const THREAT_TYPES = [
  "aiTool",
  "automation",
  "windowTitle",
  "windowClass",
  "overlay",
  "hiddenWindow",
  "renamedApp",
  "remoteSession",
  "virtualMachine",
  "virtualCamera",
  "virtualAudio",
  "virtualDisplay",
  "screenCast",
] as const;

export type ThreatType = (typeof THREAT_TYPES)[number];

// What the candidate sees. Paths, titles and the like stay in the local log.
export const threatSchema = z.strictObject({
  type: z.enum(THREAT_TYPES),
  name: z.string().max(200),
  pid: z.number().int().positive().optional(),
});

export type Threat = z.infer<typeof threatSchema>;

export const deepResultSchema = z.strictObject({
  threats: z.array(threatSchema),
  // Found but not blocking, such as a virtual camera that is installed and idle.
  notices: z.array(z.string().max(200)),
  // Checks that errored. Any of them makes a threat-free result unverified.
  failed: z.array(z.string()),
  // Facts for a reviewer that never block: elevated windows, VM hints, devices, self-checks.
  flags: z.array(z.string().max(300)).optional(),
});

export type DeepResult = z.infer<typeof deepResultSchema>;
