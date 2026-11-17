import { IpcError } from "@shared/ipc/result";
import { checkDoor } from "@shared/setup/door-check";
import { reduceSession, type SessionStep } from "@shared/session/session-machine";
import { toIpcError } from "@main/api/api-error";
import type { IdentityApi } from "@main/api/identity.api";
import type { RoleApi } from "@main/api/role.api";
import { DEFAULT_INTERVIEW_RULES } from "@main/config/interview-rules";
import { doorCheck, getGuard } from "@main/guard/flow-guard";
import type { IpcHandlers } from "@main/ipc/ipc-router";
import { record } from "@main/journal/event-journal";
import { getLanguage } from "@main/platform/locale";
import { logger } from "@main/platform/logger";
import { isThreatPid } from "@main/scanners/scanners";
import { closeWithSentinel } from "@main/sentinel/sentinel-client";
import { dispatchSession, getSession } from "@main/session/session-store";
import { readMediaAccess, requestMediaAccess } from "@main/setup/media-access";
import { runPreflight } from "@main/setup/preflight";
import { setReferencePhoto } from "@main/setup/reference-photo";
import { chooseDevice, getEvidence, updateEvidence } from "@main/setup/setup-evidence";

type SetupChannel =
  | "session.advance"
  | "session.leave"
  | "preflight.run"
  | "guard.get"
  | "guard.check"
  | "apps.close"
  | "permissions.request"
  | "identity.submitVoice"
  | "identity.submitPhoto"
  | "role.lookup"
  | "role.choose"
  | "rules.get";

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

export const createSetupHandlers = (
  identity: IdentityApi,
  role: RoleApi,
): Pick<IpcHandlers, SetupChannel> => ({
  "session.advance": async ({ to }) => {
    const current = getSession();
    if (reduceSession(current, { type: "advanced", to }) === current) {
      return { ok: false, refusal: "outOfOrder" };
    }
    if (GUARDED_DOORS.includes(to)) await doorCheck();
    if (to === "identity") updateEvidence({ media: readMediaAccess() });

    const refusal = checkDoor(to, getEvidence(), Date.now());
    if (refusal) {
      record({ type: "setup.doorRefused", to, refusal });
      return { ok: false, refusal };
    }
    return dispatchSession({ type: "advanced", to })
      ? { ok: true }
      : { ok: false, refusal: "outOfOrder" };
  },

  "session.leave": async () => {
    dispatchSession({ type: "setupLeft" });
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
    record({
      type: "apps.closed",
      target: target.kind === "app" ? target.process : "threat",
      outcome,
    });
    return outcome;
  },

  "permissions.request": async () => {
    const media = await requestMediaAccess();
    updateEvidence({ media });
    return media;
  },

  "identity.submitVoice": async ({ deviceId, ...input }) => {
    await orIpcError(identity.submitVoice({ ...input, locale: getLanguage() }));
    updateEvidence({ voiceSubmitted: true });
    chooseDevice({ microphoneId: deviceId });
    record({ type: "identity.voiceSubmitted", bytes: input.audio.byteLength });
  },

  "identity.submitPhoto": async ({ jpeg, deviceId }) => {
    const match = await orIpcError(identity.submitPhoto(jpeg));
    updateEvidence({ faceMatched: match });
    if (match) chooseDevice({ cameraId: deviceId });
    setReferencePhoto(match ? jpeg : null);
    record({ type: "identity.photoChecked", match });
    return { match };
  },

  "role.lookup": (name) => orIpcError(role.lookup(name)),

  "role.choose": async (choice) => {
    updateEvidence({ roleChoice: choice });
    record({ type: "role.chosen", custom: choice.custom });
  },

  "rules.get": async () => DEFAULT_INTERVIEW_RULES,
});
