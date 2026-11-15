// Kept free of zod so the sandboxed preload stays small.
export const IPC_CHANNELS = ["app.info"] as const;

export type IpcChannel = (typeof IPC_CHANNELS)[number];

export const IPC_INVOKE = "ipc.invoke";
