import { IpcError } from "@shared/ipc/result";
import { checkDoor } from "@shared/setup/door-check";
import { MIN_SKILLS, PHOTO_ATTEMPTS, type RoleLookupResult } from "@shared/setup/setup.schema";
import { reduceSession, type SessionStep } from "@shared/session/session-machine";
import { toIpcError } from "@main/api/api-error";
import type { IdentityApi } from "@main/api/identity.api";
import type { RoleApi } from "@main/api/role.api";
import type { RulesSource } from "@main/config/rules-source";
import { isUpdateRequired } from "@main/update/version-gate";
import { doorCheck, getGuard } from "@main/guard/flow-guard";
import type { IpcHandlers } from "@main/ipc/ipc-router";
import { record } from "@main/journal/event-journal";
import { getLanguage } from "@main/platform/locale";
import { logger } from "@main/platform/logger";
import { foundIcon, isThreatPid } from "@main/scanners/scanners";
import { closeWithSentinel, keepClosed } from "@main/sentinel/sentinel-client";
import { dispatchSession, getSession, onSessionChange } from "@main/session/session-store";
import {
  openScreenSettings,
  readMediaAccess,
  readScreenAccess,
  requestMediaAccess,
} from "@main/setup/media-access";
import { runPreflight } from "@main/setup/preflight";
import { setReferencePhoto } from "@main/setup/reference-photo";
import { chooseDevice, getEvidence, updateEvidence } from "@main/setup/setup-evidence";

type SetupChannel =
  | "session.advance"
  | "session.leave"
  | "session.back"
  | "session.practice"
  | "preflight.run"
  | "guard.get"
  | "guard.check"
  | "apps.close"
  | "apps.icon"
  | "permissions.request"
  | "identity.submitVoice"
  | "identity.submitPhoto"
  | "identity.progress"
  | "permissions.screen"
  | "permissions.openScreenSettings"
  | "role.lookup"
  | "role.choose"
  | "role.current"
  | "role.assignedSkills"
  | "rules.get";

const assertCurrent = (snapshot: ReturnType<typeof getSession>): void => {
  if (getSession() !== snapshot) throw new IpcError("WRONG_STATE");
};

const GUARDED_DOORS: readonly SessionStep[] = ["identity", "role", "rules", "locked"];

const orIpcError = async <T>(work: Promise<T>): Promise<T> => {
  try {
    return await work;
  } catch (error) {
    const ipcError = toIpcError(error);
    if (ipcError.code === "INTERNAL") logger.error("setup request failed", error);
    throw ipcError;
  }
};

// A held-up photo should not get endless tries.
const PHOTO_COOLDOWN_MS = 10 * 60 * 1000;

let photoAttempts = 0;
let photoLockedUntil = 0;
// The last lookup main made itself; a chosen role and skills must come from it.
let lookupSequence = 0;
let lastLookup: Extract<RoleLookupResult, { kind: "skills" }> | null = null;

// Leaving setup keeps the photo tries and pause, or Home would hand out fresh ones.
onSessionChange(({ step }) => {
  if (step !== "idle" && step !== "authenticated") return;
  lastLookup = null;
  if (step !== "idle") return;
  photoAttempts = 0;
  photoLockedUntil = 0;
});

const photoTries = (now: number) => {
  const retryInSeconds = Math.max(0, Math.ceil((photoLockedUntil - now) / 1000));
  const used = photoAttempts >= PHOTO_ATTEMPTS && retryInSeconds === 0 ? 0 : photoAttempts;
  return { attemptsLeft: PHOTO_ATTEMPTS - used, retryInSeconds };
};

export const createSetupHandlers = (
  identity: IdentityApi,
  role: RoleApi,
  assignedRole: () => Promise<string | null>,
  rules: RulesSource,
): Pick<IpcHandlers, SetupChannel> => ({
  "session.advance": async ({ to }) => {
    const current = getSession();
    if (reduceSession(current, { type: "advanced", to }) === current) {
      return { ok: false, refusal: "outOfOrder" };
    }
    // An app older than the server allows may not start setup at all.
    if (to === "security" && isUpdateRequired()) return { ok: false, refusal: "updateRequired" };
    if (to === "locked" && !current.practice) await rules.prepare();
    if (getSession() !== current) return { ok: false, refusal: "outOfOrder" };
    const guard = GUARDED_DOORS.includes(to) ? await doorCheck() : null;
    if (getSession() !== current) return { ok: false, refusal: "outOfOrder" };
    if (guard && guard !== "clear") return { ok: false, refusal: "guardBlocked" };
    if (to === "identity") updateEvidence({ media: readMediaAccess() });

    // Practice uses no attempt and needs no finished profile.
    const found = checkDoor(to, getEvidence(), Date.now());
    const practiceOpen = found === "noAttempts" || found === "profileIncomplete";
    const refusal = practiceOpen && current.practice ? null : found;
    if (refusal) {
      record({ type: "setup.doorRefused", to, refusal });
      return { ok: false, refusal };
    }
    return dispatchSession({ type: "advanced", to })
      ? { ok: true }
      : { ok: false, refusal: "outOfOrder" };
  },

  "session.leave": async ({ from }) => {
    if (getSession().step !== from) return { ok: false };
    return { ok: dispatchSession({ type: "setupLeft" }) };
  },

  "session.back": async ({ from }) => {
    if (getSession().step !== from) return { ok: false };
    const ok = dispatchSession({ type: "steppedBack" });
    if (ok) record({ type: "setup.steppedBack", from });
    return { ok };
  },

  "session.practice": async ({ on }) => {
    if (getSession().practice !== on) dispatchSession({ type: "practiceChosen", on });
  },

  "preflight.run": () => runPreflight(),

  "guard.get": async () => getGuard(),

  "guard.check": async () => {
    await doorCheck();
    return getGuard();
  },

  // Apps by blocklisted name; anything else only by a PID the latest deep scan reported.
  "apps.close": async (target) => {
    if (target.kind === "pid" && !isThreatPid(target.pid)) throw new IpcError("BAD_INPUT");
    const outcome = await closeWithSentinel(target);
    if (!outcome) throw new IpcError("INTERNAL");
    if (target.kind === "app") keepClosed(target.process);
    record({
      type: "apps.closed",
      target: target.kind === "app" ? target.process : "threat",
      outcome,
    });
    return outcome;
  },

  "apps.icon": (target) => foundIcon(target),

  "permissions.request": async () => {
    const candidate = getSession();
    const media = await requestMediaAccess();
    assertCurrent(candidate);
    updateEvidence({ media });
    return media;
  },

  // Practice checks nothing on the server: the steps are the same, the answer always yes.
  "identity.submitVoice": async ({ deviceId, ...input }) => {
    const current = getSession();
    if (!current.practice) {
      await orIpcError(identity.submitVoice({ ...input, locale: getLanguage() }));
    }
    assertCurrent(current);
    updateEvidence({ voiceSubmitted: true });
    chooseDevice({ microphoneId: deviceId });
    record({ type: "identity.voiceSubmitted", bytes: input.audio.byteLength });
  },

  "identity.submitPhoto": async ({ jpeg, deviceId }) => {
    const current = getSession();
    const now = Date.now();
    if (now < photoLockedUntil) throw new IpcError("RATE_LIMITED");
    if (photoAttempts >= PHOTO_ATTEMPTS) photoAttempts = 0;
    photoAttempts += 1;
    const { match, reason } = current.practice
      ? { match: true, reason: null }
      : await orIpcError(identity.submitPhoto(jpeg));
    assertCurrent(current);
    updateEvidence({ faceMatched: match });
    if (match) chooseDevice({ cameraId: deviceId });
    setReferencePhoto(match ? jpeg : null);
    record({ type: "identity.photoChecked", match, reason, attempt: photoAttempts });
    const locked = !match && photoAttempts >= PHOTO_ATTEMPTS;
    const attemptsLeft = match ? PHOTO_ATTEMPTS : PHOTO_ATTEMPTS - photoAttempts;
    if (match) photoAttempts = 0;
    if (locked) photoLockedUntil = now + PHOTO_COOLDOWN_MS;
    return { match, reason, attemptsLeft, retryInSeconds: locked ? PHOTO_COOLDOWN_MS / 1000 : 0 };
  },

  "permissions.screen": async () => readScreenAccess(),

  "permissions.openScreenSettings": () => openScreenSettings(),

  "identity.progress": async () => {
    const { voiceSubmitted, faceMatched } = getEvidence();
    return { voiceSubmitted, faceMatched, ...photoTries(Date.now()) };
  },

  "role.lookup": async (name) => {
    const current = getSession();
    const lookup = ++lookupSequence;
    const result = await orIpcError(role.lookup(name));
    assertCurrent(current);
    if (lookup !== lookupSequence) throw new IpcError("WRONG_STATE");
    lastLookup = result.kind === "skills" ? result : null;
    return result;
  },

  // Nothing here is the renderer's word: an assigned role must exist, and a custom role
  // and its skills must come from main's own last lookup.
  "role.choose": async (choice) => {
    const current = getSession();
    if (!choice.custom) {
      if (!(await orIpcError(assignedRole()))) throw new IpcError("REJECTED");
    } else {
      const known = new Set(lastLookup?.skills ?? []);
      const valid =
        lastLookup?.role === choice.role &&
        choice.skills.length >= Math.min(MIN_SKILLS, known.size) &&
        choice.skills.every((skill) => known.has(skill));
      if (!valid) throw new IpcError("BAD_INPUT");
    }
    if (getSession() !== current) throw new IpcError("WRONG_STATE");
    updateEvidence({ roleChoice: choice });
    record({ type: "role.chosen", custom: choice.custom });
  },

  // Only shows the assigned role's skills; it must not replace the lookup a custom choice is
  // checked against.
  "role.assignedSkills": async () => {
    const assigned = await orIpcError(assignedRole());
    if (!assigned) throw new IpcError("REJECTED");
    return orIpcError(role.lookup(assigned));
  },

  "role.current": async () => {
    const choice = getEvidence().roleChoice;
    const options = choice?.custom && lastLookup?.role === choice.role ? lastLookup.skills : [];
    return { choice, options };
  },

  "rules.get": async () => {
    await rules.refresh();
    return rules.current().rules;
  },
});
