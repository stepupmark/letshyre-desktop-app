// Kept free of zod so the sandboxed preload stays small.
export const IPC_CHANNELS = [
  "app.info",
  "session.get",
  "auth.login",
  "auth.logout",
  "profile.get",
  "profile.photo",
  "locale.get",
  "locale.set",
] as const;

export type IpcChannel = (typeof IPC_CHANNELS)[number];

export const IPC_EVENTS = ["session.changed"] as const;

export type IpcEvent = (typeof IPC_EVENTS)[number];

export const IPC_INVOKE = "ipc.invoke";
export const IPC_EVENT = "ipc.event";
