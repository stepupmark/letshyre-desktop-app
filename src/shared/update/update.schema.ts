import { z } from "zod";

export const UPDATE_STATUSES = ["idle", "downloading", "ready"] as const;

export const updateStateSchema = z.strictObject({
  status: z.enum(UPDATE_STATUSES),
  version: z.string().nullable(),
  percent: z.number().nullable(),
});

export type UpdateState = z.infer<typeof updateStateSchema>;
