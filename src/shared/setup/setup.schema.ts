import { z } from "zod";
import { DOOR_REFUSALS } from "./door-check";
import { BACK_STEPS, SESSION_STEPS, SETUP_STEPS } from "@shared/session/session-machine";

export const advanceInputSchema = z.strictObject({ to: z.enum(SESSION_STEPS) });

// Back and leave name the step the candidate saw, so a late request can't move a newer one.
export const backInputSchema = z.strictObject({ from: z.enum(BACK_STEPS) });
export const leaveInputSchema = z.strictObject({ from: z.enum(SETUP_STEPS) });
export const movedSchema = z.strictObject({ ok: z.boolean() });

export const MEDIA_ACCESS = [
  "granted",
  "denied",
  "restricted",
  "not-determined",
  "unknown",
] as const;

export const mediaAccessSchema = z.strictObject({
  camera: z.enum(MEDIA_ACCESS),
  microphone: z.enum(MEDIA_ACCESS),
  // macOS only: without it the recording captures the wallpaper.
  screen: z.enum(MEDIA_ACCESS).optional(),
});

export const screenAccessSchema = z.strictObject({ required: z.boolean(), granted: z.boolean() });

export type MediaAccess = z.infer<typeof mediaAccessSchema>;

export const VOICE_MAX_BYTES = 5 * 1024 * 1024;
export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;
export const STATEMENT_MAX_LENGTH = 500;

const bytes = (max: number) =>
  z.instanceof(Uint8Array).refine((value) => value.byteLength > 0 && value.byteLength <= max);

// The device that made the sample, so the interview opens that one and not the OS default.
const deviceId = z.string().max(256).nullable();

export const voiceInputSchema = z.strictObject({
  audio: bytes(VOICE_MAX_BYTES),
  mimeType: z.string().regex(/^audio\/(webm|ogg|mp4|wav)(;.*)?$/),
  statement: z.string().max(STATEMENT_MAX_LENGTH),
  deviceId,
});

// `declined`: the candidate said they cannot turn their head. `unchecked`: the on-device face
// model did not run. A reviewer checks both.
const headTurnSchema = z.enum(["done", "declined", "unchecked"]);

export type HeadTurn = z.infer<typeof headTurnSchema>;

export const photoInputSchema = z.strictObject({
  jpeg: bytes(PHOTO_MAX_BYTES),
  deviceId,
  headTurn: headTurnSchema,
});

export const chosenDevicesSchema = z.strictObject({
  cameraId: z.string().nullable(),
  microphoneId: z.string().nullable(),
});

export type ChosenDevices = z.infer<typeof chosenDevicesSchema>;

// Why a photo did not match, when the server says; null is a plain mismatch.
export const PHOTO_REASONS = ["noProfilePhoto", "noFace", "multipleFaces", "poorQuality"] as const;

export type PhotoReason = (typeof PHOTO_REASONS)[number];

export const photoResultSchema = z.strictObject({
  match: z.boolean(),
  reason: z.enum(PHOTO_REASONS).nullable(),
  attemptsLeft: z.number().int().min(0),
  retryInSeconds: z.number().int().min(0),
});

export type PhotoResult = z.infer<typeof photoResultSchema>;

// Photo tries per setup before main pauses them.
export const PHOTO_ATTEMPTS = 5;

export const identityProgressSchema = z.strictObject({
  voiceSubmitted: z.boolean(),
  faceMatched: z.boolean(),
  attemptsLeft: z.number().int().min(0),
  retryInSeconds: z.number().int().min(0),
});

export type IdentityProgress = z.infer<typeof identityProgressSchema>;

// Skills a candidate may keep from the list; fewer would make too thin an interview.
export const MIN_SKILLS = 3;

export const ROLE_MAX_LENGTH = 120;

export const roleLookupResultSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("clarify"), suggestions: z.array(z.string()) }),
  z.strictObject({ kind: z.literal("skills"), role: z.string(), skills: z.array(z.string()) }),
  // The server did not recognise it as a job role.
  z.strictObject({ kind: z.literal("invalid") }),
]);

export type RoleLookupResult = z.infer<typeof roleLookupResultSchema>;

export const roleChoiceSchema = z.discriminatedUnion("custom", [
  z.strictObject({ custom: z.literal(false) }),
  z.strictObject({
    custom: z.literal(true),
    role: z.string().trim().min(1).max(ROLE_MAX_LENGTH),
    skills: z.array(z.string().max(ROLE_MAX_LENGTH)).max(50),
  }),
]);

export type RoleChoice = z.infer<typeof roleChoiceSchema>;

// The role main holds, and for a custom one the skills it was picked from.
export const currentRoleSchema = z.strictObject({
  choice: roleChoiceSchema.nullable(),
  options: z.array(z.string().max(ROLE_MAX_LENGTH)).max(50),
});

export type CurrentRole = z.infer<typeof currentRoleSchema>;

export const interviewRulesSchema = z.strictObject({
  strikes: z.number(),
  faceInARow: z.number(),
  faceTotal: z.number(),
  disconnects: z.number(),
  heldSeconds: z.number(),
});

export type InterviewRules = z.infer<typeof interviewRulesSchema>;

export const shownRulesSchema = interviewRulesSchema.extend({ durationMinutes: z.number() });

export const advanceResultSchema = z.discriminatedUnion("ok", [
  z.strictObject({ ok: z.literal(true) }),
  z.strictObject({ ok: z.literal(false), refusal: z.enum([...DOOR_REFUSALS, "outOfOrder"]) }),
]);

export type AdvanceResult = z.infer<typeof advanceResultSchema>;
