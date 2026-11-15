import { z } from "zod";
import { loginInputSchema, loginResultSchema } from "@shared/auth/auth.schema";
import { LANGUAGE_CODES } from "@shared/i18n/languages";
import { candidateProfileSchema } from "@shared/profile/profile.schema";
import {
  SESSION_STEPS,
  SETUP_STEPS,
  sessionSnapshotSchema,
  type SessionStep,
} from "@shared/session/session-machine";
import type { IpcChannel, IpcEvent } from "./channels";

export const WINDOW_ROLES = ["setup", "interview"] as const;

export type WindowRole = (typeof WINDOW_ROLES)[number];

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

const languageSchema = z.enum(LANGUAGE_CODES);

type ContractEntry = {
  input: z.ZodType;
  output: z.ZodType;
  roles: readonly WindowRole[];
  states: readonly SessionStep[];
};

const BEFORE_LOCK = ["idle", ...SETUP_STEPS] as const;

export const contract = {
  "app.info": {
    input: z.void(),
    output: appInfoSchema,
    roles: WINDOW_ROLES,
    states: SESSION_STEPS,
  },
  "session.get": {
    input: z.void(),
    output: sessionSnapshotSchema,
    roles: WINDOW_ROLES,
    states: SESSION_STEPS,
  },
  "auth.login": {
    input: loginInputSchema,
    output: loginResultSchema,
    roles: ["setup"],
    states: ["idle"],
  },
  "auth.logout": {
    input: z.void(),
    output: z.void(),
    roles: ["setup"],
    states: [...SETUP_STEPS, "done"],
  },
  "profile.get": {
    input: z.void(),
    output: candidateProfileSchema,
    roles: ["setup"],
    states: SETUP_STEPS,
  },
  "profile.photo": {
    input: z.void(),
    output: z.string().nullable(),
    roles: ["setup"],
    states: SETUP_STEPS,
  },
  "locale.get": {
    input: z.void(),
    output: languageSchema,
    roles: WINDOW_ROLES,
    states: SESSION_STEPS,
  },
  "locale.set": { input: languageSchema, output: z.void(), roles: ["setup"], states: BEFORE_LOCK },
} as const satisfies Record<IpcChannel, ContractEntry>;

export const events = {
  "session.changed": sessionSnapshotSchema,
} as const satisfies Record<IpcEvent, z.ZodType>;

export type IpcInput<C extends IpcChannel> = z.input<(typeof contract)[C]["input"]>;
export type IpcOutput<C extends IpcChannel> = z.output<(typeof contract)[C]["output"]>;
export type IpcEventPayload<E extends IpcEvent> = z.output<(typeof events)[E]>;
