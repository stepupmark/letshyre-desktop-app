import { z } from "zod";
import { blockedImageSchema, closeOutcomeSchema, type CloseTarget } from "./close-plan";
import { INTERNET_LEVELS, wifiStatusSchema, type WifiJoin } from "@shared/wifi/wifi.schema";
import { deepResultSchema } from "./threat.schema";

export const machineScanSchema = z.strictObject({
  // Lowercased image names of everything running.
  processes: z.array(z.string()),
  // Physical panels, which counts both screens in Windows' Duplicate mode. Null when the
  // platform has no such count or the query failed.
  monitors: z.number().int().nonnegative().nullable(),
  // Lowercased image names that own a visible window. Null when windows could not be listed.
  windowed: z.array(z.string()).nullable(),
  // Where each blocked image and each threat's PID runs from, for its icon. Stays in main.
  paths: z.record(z.string(), z.string()),
  deep: deepResultSchema,
});

export type MachineScan = z.infer<typeof machineScanSchema>;

// Apps the candidate closed; the sentinel closes them again the moment they start.
export const keepClosedSchema = z.strictObject({ images: z.array(blockedImageSchema) });

export type KeepClosed = z.infer<typeof keepClosedSchema>;

export type SentinelCommand =
  | { op: "scan" }
  | { op: "close"; input: CloseTarget }
  | { op: "lockdown"; input: { on: boolean } }
  | { op: "foreground" }
  | { op: "keepClosed"; input: KeepClosed }
  | { op: "internet" }
  | { op: "wifiLook" }
  | { op: "wifiJoin"; input: WifiJoin }
  | { op: "wifiOn" };

export const internetResultSchema = z.enum(INTERNET_LEVELS);
export const wifiLookSchema = wifiStatusSchema.omit({ internet: true });
export const wifiOnSchema = z.boolean();

export const foregroundResultSchema = z.strictObject({
  name: z.string().nullable(),
  pid: z.number().int().nullable(),
  // Runs from the Windows folder, or as the system, which hides its path from us.
  fromWindows: z.boolean(),
});
export type ForegroundOwner = z.infer<typeof foregroundResultSchema>;

// Whether the keyboard hook is in place. Platforms without one report false.
export const lockdownResultSchema = z.strictObject({ keysBlocked: z.boolean() });

export type SentinelOp = SentinelCommand["op"];

export type MainMessage = (SentinelCommand & { id: number }) | { op: "ping" };

export const sentinelMessageSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("ready") }),
  z.strictObject({ type: z.literal("pong") }),
  z.strictObject({ type: z.literal("result"), id: z.number(), data: z.unknown() }),
  z.strictObject({ type: z.literal("failed"), id: z.number(), message: z.string() }),
  z.strictObject({
    type: z.literal("input"),
    injected: z.number().int().nonnegative(),
    printScreen: z.number().int().nonnegative(),
  }),
  z.strictObject({
    type: z.literal("processStarted"),
    name: z.string(),
    pid: z.number().int(),
  }),
  z.strictObject({
    type: z.literal("keptClosed"),
    image: z.string(),
    outcome: closeOutcomeSchema,
  }),
]);

export type SentinelMessage = z.infer<typeof sentinelMessageSchema>;
