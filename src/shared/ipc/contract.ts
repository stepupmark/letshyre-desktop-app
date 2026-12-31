import { z } from "zod";
import {
  loginInputSchema,
  loginResultSchema,
  signInAgainInputSchema,
  signInAgainResultSchema,
} from "@shared/auth/auth.schema";
import { motionPreferenceSchema } from "@shared/display/motion";
import { textSizeSchema } from "@shared/display/text-size";
import { LANGUAGE_CODES } from "@shared/i18n/languages";
import {
  answerInputSchema,
  draftInputSchema,
  voiceDraftInputSchema,
} from "@shared/interview/interview.schema";
import { interviewViewSchema } from "@shared/interview/interview-machine";
import { guardStateSchema } from "@shared/policy/guard-machine";
import { preflightResultSchema } from "@shared/policy/scan.schema";
import { candidateProfileSchema } from "@shared/profile/profile.schema";
import { resetResultSchema } from "@shared/auth/password-reset.schema";
import { scorecardItemSchema, scorecardSchema } from "@shared/scorecard/scorecard.schema";
import { closeOutcomeSchema, closeTargetSchema } from "@shared/sentinel/close-plan";
import {
  advanceInputSchema,
  backInputSchema,
  chosenDevicesSchema,
  currentRoleSchema,
  identityProgressSchema,
  advanceResultSchema,
  leaveInputSchema,
  mediaAccessSchema,
  movedSchema,
  photoInputSchema,
  photoResultSchema,
  roleChoiceSchema,
  roleLookupResultSchema,
  screenAccessSchema,
  ROLE_MAX_LENGTH,
  shownRulesSchema,
  voiceInputSchema,
} from "@shared/setup/setup.schema";
import {
  BACK_STEPS,
  SESSION_STEPS,
  SETUP_STEPS,
  sessionSnapshotSchema,
  type SessionStep,
} from "@shared/session/session-machine";
import { CAMERA_HINTS, CAMERA_STATES } from "@shared/vision/camera-incidents";
import { updateStateSchema } from "@shared/update/update.schema";
import { DEGRADE_REASONS, DEVICE_TIERS, tierSettingsSchema } from "@shared/vision/device-tier";
import { joinOutcomeSchema, wifiJoinSchema, wifiStatusSchema } from "@shared/wifi/wifi.schema";
import type { IpcChannel, IpcEvent } from "./channels";

export const WINDOW_ROLES = ["setup", "interview", "recorder"] as const;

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

const languageSchema = z.enum(LANGUAGE_CODES);

type ContractEntry = {
  input: z.ZodType;
  output: z.ZodType;
  roles: readonly WindowRole[];
  states: readonly SessionStep[];
};

const BEFORE_LOCK = ["idle", ...SETUP_STEPS] as const;
const SETUP: readonly WindowRole[] = ["setup"];
const INTERVIEW: readonly WindowRole[] = ["interview"];
const RECORDER: readonly WindowRole[] = ["recorder"];
const LOCKED = ["locked", "interviewing", "submitting", "done"] as const;

export const contract = {
  "app.info": {
    input: z.void(),
    output: appInfoSchema,
    roles: WINDOW_ROLES,
    states: SESSION_STEPS,
  },
  "app.diagnostics": { input: z.void(), output: z.void(), roles: SETUP, states: SESSION_STEPS },
  "app.keystore": { input: z.void(), output: z.boolean(), roles: SETUP, states: SESSION_STEPS },
  "app.privacy": { input: z.void(), output: z.void(), roles: SETUP, states: SESSION_STEPS },
  "app.removeLocalData": {
    input: z.void(),
    output: z.strictObject({ keptUploads: z.number().int().min(0) }),
    roles: SETUP,
    states: ["idle"],
  },
  // A failure only the page can see. It carries the error's kind and the query, never its text.
  "app.reportError": {
    input: z.strictObject({
      source: z.enum(["query", "mutation", "render"]),
      key: z.string().max(200),
      kind: z.string().max(60),
    }),
    output: z.void(),
    roles: WINDOW_ROLES,
    states: SESSION_STEPS,
  },
  "session.get": {
    input: z.void(),
    output: sessionSnapshotSchema,
    roles: WINDOW_ROLES,
    states: SESSION_STEPS,
  },
  "session.practice": {
    input: z.strictObject({ on: z.boolean() }),
    output: z.void(),
    roles: SETUP,
    states: ["authenticated"],
  },
  "checkup.run": {
    input: z.void(),
    output: z.strictObject({
      uplinkMbps: z.number().min(0).nullable(),
      uplinkFailed: z.boolean(),
      tier: z.enum(DEVICE_TIERS),
    }),
    roles: SETUP,
    states: ["authenticated"],
  },
  "checkup.disk": {
    input: z.void(),
    output: z.strictObject({ freeMegabytes: z.number().min(0).nullable() }),
    roles: SETUP,
    states: ["authenticated", "security"],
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
  "password.sendCode": {
    input: z.strictObject({ email: z.email().max(254) }),
    output: resetResultSchema,
    roles: SETUP,
    states: ["idle"],
  },
  "password.verifyCode": {
    input: z.strictObject({ code: z.string().regex(/^\d{6}$/) }),
    output: resetResultSchema,
    roles: SETUP,
    states: ["idle"],
  },
  "password.reset": {
    input: z.strictObject({ password: z.string().min(8).max(128) }),
    output: resetResultSchema,
    roles: SETUP,
    states: ["idle"],
  },
  "scorecards.list": {
    input: z.void(),
    output: z.array(scorecardItemSchema),
    roles: SETUP,
    states: ["authenticated"],
  },
  "scorecards.get": {
    input: z.strictObject({ id: z.string().regex(/^[\w-]{1,64}$/) }),
    output: scorecardSchema,
    roles: SETUP,
    states: ["authenticated"],
  },
  "scorecards.audio": {
    input: z.strictObject({
      id: z.string().regex(/^[\w-]{1,64}$/),
      index: z.number().int().min(0).max(200),
    }),
    output: z.strictObject({ type: z.string().max(100), bytes: z.instanceof(Uint8Array) }),
    roles: SETUP,
    states: ["authenticated"],
  },
  "profile.photo": {
    input: z.void(),
    output: z.string().nullable(),
    roles: ["setup"],
    states: SETUP_STEPS,
  },
  "profile.openWeb": {
    input: z.void(),
    output: z.void(),
    roles: ["setup"],
    states: ["authenticated"],
  },
  "locale.get": {
    input: z.void(),
    output: languageSchema,
    roles: WINDOW_ROLES,
    states: SESSION_STEPS,
  },
  "locale.set": { input: languageSchema, output: z.void(), roles: ["setup"], states: BEFORE_LOCK },
  "textSize.get": {
    input: z.void(),
    output: textSizeSchema,
    roles: WINDOW_ROLES,
    states: SESSION_STEPS,
  },
  "textSize.set": {
    input: textSizeSchema,
    output: z.void(),
    roles: ["setup"],
    states: SESSION_STEPS,
  },
  "motion.get": {
    input: z.void(),
    output: motionPreferenceSchema,
    roles: WINDOW_ROLES,
    states: SESSION_STEPS,
  },
  "motion.set": {
    input: motionPreferenceSchema,
    output: z.void(),
    roles: ["setup"],
    states: SESSION_STEPS,
  },
  "session.advance": {
    input: advanceInputSchema,
    output: advanceResultSchema,
    roles: SETUP,
    states: SETUP_STEPS,
  },
  "session.leave": {
    input: leaveInputSchema,
    output: movedSchema,
    roles: SETUP,
    states: SETUP_STEPS,
  },
  "session.back": { input: backInputSchema, output: movedSchema, roles: SETUP, states: BACK_STEPS },
  "preflight.run": {
    input: z.void(),
    output: preflightResultSchema,
    roles: SETUP,
    states: ["security"],
  },
  "guard.get": { input: z.void(), output: guardStateSchema, roles: SETUP, states: SETUP_STEPS },
  "guard.check": { input: z.void(), output: guardStateSchema, roles: SETUP, states: SETUP_STEPS },
  // Never during the interview: closing apps then would hide what was running.
  "apps.close": {
    input: closeTargetSchema,
    output: closeOutcomeSchema,
    roles: SETUP,
    states: ["security", "permissions", "identity", "role", "rules"],
  },
  "apps.icon": {
    input: closeTargetSchema,
    output: z.string().nullable(),
    roles: SETUP,
    states: ["security", "permissions", "identity", "role", "rules"],
  },
  "permissions.request": {
    input: z.void(),
    output: mediaAccessSchema,
    roles: SETUP,
    states: ["permissions"],
  },
  "identity.submitVoice": {
    input: voiceInputSchema,
    output: z.void(),
    roles: SETUP,
    states: ["identity"],
  },
  "identity.submitPhoto": {
    input: photoInputSchema,
    output: photoResultSchema,
    roles: SETUP,
    states: ["identity"],
  },
  "permissions.screen": {
    input: z.void(),
    output: screenAccessSchema,
    roles: SETUP,
    states: ["authenticated", "permissions"],
  },
  "permissions.openScreenSettings": {
    input: z.void(),
    output: z.void(),
    roles: SETUP,
    states: ["authenticated", "permissions"],
  },
  // Whether Windows keeps the nearby Wi-Fi networks from the app. Asking is what brings up
  // Windows' own location question.
  "permissions.wifi": {
    input: z.void(),
    output: z.strictObject({ hidden: z.boolean() }),
    roles: SETUP,
    states: ["permissions"],
  },
  "permissions.openLocationSettings": {
    input: z.void(),
    output: z.void(),
    roles: SETUP,
    states: ["permissions"],
  },
  "identity.progress": {
    input: z.void(),
    output: identityProgressSchema,
    roles: SETUP,
    states: ["identity"],
  },
  "role.lookup": {
    input: z.string().trim().min(1).max(ROLE_MAX_LENGTH),
    output: roleLookupResultSchema,
    roles: SETUP,
    states: ["role"],
  },
  "role.choose": { input: roleChoiceSchema, output: z.void(), roles: SETUP, states: ["role"] },
  "role.current": {
    input: z.void(),
    output: currentRoleSchema,
    roles: SETUP,
    states: ["role", "rules"],
  },
  "role.assignedSkills": {
    input: z.void(),
    output: roleLookupResultSchema,
    roles: SETUP,
    states: ["role"],
  },
  "rules.get": { input: z.void(), output: shownRulesSchema, roles: SETUP, states: ["rules"] },
  "interview.get": {
    input: z.void(),
    output: interviewViewSchema,
    roles: INTERVIEW,
    states: LOCKED,
  },
  "interview.begin": { input: z.void(), output: z.void(), roles: INTERVIEW, states: ["locked"] },
  "interview.answer": {
    input: answerInputSchema,
    output: z.void(),
    roles: INTERVIEW,
    states: ["interviewing"],
  },
  "interview.signIn": {
    input: signInAgainInputSchema,
    output: signInAgainResultSchema,
    roles: INTERVIEW,
    states: ["interviewing"],
  },
  "interview.saveDraft": {
    input: draftInputSchema,
    output: z.void(),
    roles: INTERVIEW,
    states: ["interviewing"],
  },
  "interview.saveVoice": {
    input: voiceDraftInputSchema,
    output: z.void(),
    roles: INTERVIEW,
    states: ["interviewing"],
  },
  // Sent whenever a voice question closes; main uses it only when the interview is ending.
  "interview.finishVoice": {
    input: voiceDraftInputSchema,
    output: z.void(),
    roles: INTERVIEW,
    states: ["interviewing", "submitting", "done"],
  },
  "interview.dismissWarning": {
    input: z.void(),
    output: z.void(),
    roles: INTERVIEW,
    states: ["interviewing", "submitting"],
  },
  "interview.closeApps": {
    input: z.void(),
    output: z.boolean(),
    roles: INTERVIEW,
    states: ["interviewing"],
  },
  "interview.retrySubmit": {
    input: z.void(),
    output: z.void(),
    roles: INTERVIEW,
    states: ["submitting"],
  },
  "interview.exit": {
    input: z.void(),
    output: z.void(),
    roles: INTERVIEW,
    states: LOCKED,
  },
  "interview.exitShown": { input: z.void(), output: z.void(), roles: INTERVIEW, states: LOCKED },
  "interview.finish": { input: z.void(), output: z.void(), roles: INTERVIEW, states: ["done"] },
  // Refused by main unless the interview is offline, so Wi-Fi can be used only to reconnect.
  "wifi.status": {
    input: z.void(),
    output: wifiStatusSchema,
    roles: INTERVIEW,
    states: ["interviewing"],
  },
  "wifi.join": {
    input: wifiJoinSchema,
    output: joinOutcomeSchema,
    roles: INTERVIEW,
    states: ["interviewing"],
  },
  "wifi.turnOn": {
    input: z.void(),
    output: z.boolean(),
    roles: INTERVIEW,
    states: ["interviewing"],
  },
  "vision.frame": {
    input: z.strictObject({
      jpeg: z.instanceof(Uint8Array).refine((bytes) => bytes.byteLength <= 2 * 1024 * 1024),
    }),
    output: z.void(),
    roles: INTERVIEW,
    states: ["interviewing"],
  },
  "media.devices": {
    input: z.void(),
    output: chosenDevicesSchema,
    roles: ["interview", "recorder"],
    states: LOCKED,
  },
  "media.opened": {
    input: z.strictObject({
      kind: z.enum(["camera", "microphone"]),
      label: z.string().max(200),
    }),
    output: z.void(),
    roles: ["interview", "recorder"],
    states: ["interviewing"],
  },
  // The chosen microphone stopped working, so answers and the recording move to another.
  "media.chooseMicrophone": {
    input: z.strictObject({ deviceId: z.string().min(1).max(200) }),
    output: z.void(),
    roles: INTERVIEW,
    states: ["interviewing"],
  },
  "vision.cameraState": {
    input: z.enum(CAMERA_STATES),
    output: z.void(),
    roles: INTERVIEW,
    states: ["interviewing"],
  },
  "vision.local": {
    input: z.strictObject({
      faces: z.number().int().min(0).max(20),
      phone: z.number().min(0).max(1).nullable(),
    }),
    output: z.void(),
    roles: INTERVIEW,
    states: ["interviewing"],
  },
  "vision.config": {
    input: z.void(),
    output: tierSettingsSchema,
    roles: ["interview", "recorder"],
    states: LOCKED,
  },
  "vision.degrade": {
    input: z.strictObject({ reason: z.enum(DEGRADE_REASONS) }),
    output: tierSettingsSchema,
    roles: INTERVIEW,
    states: ["interviewing"],
  },
  "update.get": { input: z.void(), output: updateStateSchema, roles: SETUP, states: SESSION_STEPS },
  "update.install": {
    input: z.void(),
    output: z.strictObject({ ok: z.boolean() }),
    roles: SETUP,
    states: ["idle", "authenticated"],
  },
  "recording.config": {
    input: z.void(),
    output: z.strictObject({ bitsPerSecond: z.number(), live: z.boolean() }),
    roles: RECORDER,
    states: LOCKED,
  },
  "recording.chunk": {
    input: z.strictObject({
      bytes: z.instanceof(Uint8Array).refine((bytes) => bytes.byteLength <= 32 * 1024 * 1024),
    }),
    output: z.void(),
    roles: RECORDER,
    states: LOCKED,
  },
  "recording.alive": { input: z.void(), output: z.void(), roles: RECORDER, states: LOCKED },
  "recording.sound": {
    input: z.strictObject({ working: z.boolean() }),
    output: z.void(),
    roles: RECORDER,
    states: LOCKED,
  },
  "recording.failed": {
    input: z.strictObject({ message: z.string().max(500), stopped: z.boolean() }),
    output: z.void(),
    roles: RECORDER,
    states: LOCKED,
  },
  "recording.stopped": { input: z.void(), output: z.void(), roles: RECORDER, states: LOCKED },
  "recording.diskSpace": {
    input: z.void(),
    output: z.strictObject({ enough: z.boolean() }),
    roles: INTERVIEW,
    states: LOCKED,
  },
  "recording.progress": {
    input: z.void(),
    output: z.strictObject({
      pending: z.number().int().nonnegative(),
      total: z.number().int().nonnegative(),
      failed: z.number().int().nonnegative(),
      settled: z.boolean(),
    }),
    roles: ["setup", "interview"],
    states: SESSION_STEPS,
  },
  "recording.speech": {
    input: z.strictObject({ speechMs: z.number().int().min(0).max(600_000) }),
    output: z.void(),
    roles: RECORDER,
    states: LOCKED,
  },
} as const satisfies Record<IpcChannel, ContractEntry>;

export const events = {
  "session.changed": sessionSnapshotSchema,
  "guard.changed": guardStateSchema,
  "interview.changed": interviewViewSchema,
  "interview.sending": z.strictObject({
    questionNumber: z.number().int(),
    sent: z.number().min(0).max(1),
  }),
  "interview.exitRequested": z.strictObject({}),
  "vision.frameRequested": z.strictObject({ delayMs: z.number().int().min(0).max(10_000) }),
  "vision.fallback": z.strictObject({ on: z.boolean() }),
  "interview.hint": z.strictObject({ hint: z.enum(CAMERA_HINTS) }),
  "interview.health": z.strictObject({
    online: z.boolean(),
    camera: z.boolean(),
    recording: z.enum(["starting", "on", "trouble"]),
    sound: z.boolean(),
    scanner: z.boolean(),
  }),
  "update.changed": updateStateSchema,
  "motion.changed": z.strictObject({ preference: motionPreferenceSchema }),
  "media.microphoneChanged": z.strictObject({ microphoneId: z.string() }),
  "recording.setBitrate": z.strictObject({ bitsPerSecond: z.number().int().positive() }),
  "recording.start": z.strictObject({}),
  "recording.stop": z.strictObject({}),
} as const satisfies Record<IpcEvent, z.ZodType>;

export type IpcInput<C extends IpcChannel> = z.input<(typeof contract)[C]["input"]>;
export type IpcOutput<C extends IpcChannel> = z.output<(typeof contract)[C]["output"]>;
export type IpcEventPayload<E extends IpcEvent> = z.output<(typeof events)[E]>;
