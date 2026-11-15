import { contextBridge, ipcRenderer } from "electron";
import { IPC_CHANNELS, IPC_INVOKE } from "@shared/ipc/channels";

const allowed = new Set<string>(IPC_CHANNELS);

contextBridge.exposeInMainWorld("api", {
  invoke: (channel: string, input?: unknown): Promise<unknown> => {
    if (!allowed.has(channel)) return Promise.reject(new Error(`Unknown channel: ${channel}`));
    return ipcRenderer.invoke(IPC_INVOKE, channel, input);
  },
});
