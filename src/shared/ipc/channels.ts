// Kept free of zod so the sandboxed preload stays small.
export const IPC_CHANNELS = [
  "app.info",
  "session.get",
  "session.advance",
  "session.leave",
  "auth.login",
  "auth.logout",
  "profile.get",
  "profile.photo",
  "locale.get",
  "locale.set",
  "preflight.run",
  "guard.get",
  "guard.check",
  "apps.close",
  "permissions.request",
  "identity.submitVoice",
  "identity.submitPhoto",
  "role.lookup",
  "role.choose",
  "rules.get",
  "interview.get",
  "interview.begin",
  "interview.answer",
  "interview.saveDraft",
  "interview.saveVoice",
  "interview.dismissWarning",
  "interview.retrySubmit",
  "interview.exit",
  "interview.exitShown",
  "interview.finish",
  "media.devices",
  "media.opened",
  "vision.frame",
  "vision.cameraState",
  "vision.local",
  "vision.config",
  "vision.degrade",
  "update.get",
  "update.install",
  "recording.config",
  "recording.chunk",
  "recording.failed",
  "recording.stopped",
  "recording.speech",
  "recording.recapture",
  "recording.diskSpace",
] as const;

export type IpcChannel = (typeof IPC_CHANNELS)[number];

export const IPC_EVENTS = [
  "session.changed",
  "guard.changed",
  "interview.changed",
  "interview.exitRequested",
  "vision.frameRequested",
  "vision.fallback",
  "interview.hint",
  "update.changed",
  "recording.setBitrate",
  "recording.stop",
] as const;

export type IpcEvent = (typeof IPC_EVENTS)[number];

export const IPC_INVOKE = "ipc.invoke";
export const IPC_EVENT = "ipc.event";
