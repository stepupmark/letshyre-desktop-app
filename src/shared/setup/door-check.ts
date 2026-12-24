import type { GuardState } from "@shared/policy/guard-machine";
import type { SessionStep } from "@shared/session/session-machine";
import type { HeadTurn, MediaAccess, RoleChoice } from "./setup.schema";

export const PREFLIGHT_MAX_AGE_MS = 60_000;

export const DOOR_REFUSALS = [
  "noAttempts",
  "profileIncomplete",
  "preflightStale",
  "mediaDenied",
  "identityIncomplete",
  "roleMissing",
  "guardBlocked",
  "notAvailable",
  "updateRequired",
] as const;

export type DoorRefusal = (typeof DOOR_REFUSALS)[number];

export type SetupEvidence = {
  attemptsRemaining: number | null;
  profileComplete: boolean | null;
  preflightPassedAt: number | null;
  media: MediaAccess | null;
  voiceSubmitted: boolean;
  faceMatched: boolean;
  // How the matched photo was shown to be of a live person. It opens no door.
  headTurn: HeadTurn | null;
  roleChoice: RoleChoice | null;
  guard: GuardState["status"];
};

export const emptyEvidence: SetupEvidence = {
  attemptsRemaining: null,
  profileComplete: null,
  preflightPassedAt: null,
  media: null,
  voiceSubmitted: false,
  faceMatched: false,
  headTurn: null,
  roleChoice: null,
  guard: "clear",
};

// What must already be true, in main's own records, before the session moves to `to`.
export const checkDoor = (to: SessionStep, e: SetupEvidence, now: number): DoorRefusal | null => {
  switch (to) {
    case "security":
      if (e.attemptsRemaining !== null && e.attemptsRemaining <= 0) return "noAttempts";
      return e.profileComplete === true ? null : "profileIncomplete";
    case "permissions":
      return e.preflightPassedAt !== null && now - e.preflightPassedAt <= PREFLIGHT_MAX_AGE_MS
        ? null
        : "preflightStale";
    case "identity":
      if (e.guard !== "clear") return "guardBlocked";
      return e.media?.camera === "granted" &&
        e.media.microphone === "granted" &&
        (e.media.screen ?? "granted") === "granted"
        ? null
        : "mediaDenied";
    case "role":
      if (e.guard !== "clear") return "guardBlocked";
      return e.voiceSubmitted && e.faceMatched ? null : "identityIncomplete";
    case "rules":
      if (e.guard !== "clear") return "guardBlocked";
      return e.roleChoice ? null : "roleMissing";
    case "locked":
      if (e.guard !== "clear") return "guardBlocked";
      if (e.profileComplete !== true) return "profileIncomplete";
      return e.roleChoice ? null : "roleMissing";
    default:
      return null;
  }
};
