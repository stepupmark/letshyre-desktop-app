import { z } from "zod";
import type { IpcChannel } from "./channels";

export const appInfoSchema = z.strictObject({
  name: z.string(),
  version: z.string(),
  electron: z.string(),
  chrome: z.string(),
  node: z.string(),
  platform: z.string(),
  arch: z.string(),
  isPackaged: z.boolean(),
});

export type AppInfo = z.infer<typeof appInfoSchema>;

export const contract = {
  "app.info": { input: z.void(), output: appInfoSchema },
} as const satisfies Record<IpcChannel, { input: z.ZodType; output: z.ZodType }>;

export type IpcInput<C extends IpcChannel> = z.input<(typeof contract)[C]["input"]>;
export type IpcOutput<C extends IpcChannel> = z.output<(typeof contract)[C]["output"]>;
