import { contextBridge, ipcRenderer, type IpcRendererEvent } from "electron";
import { IPC_CHANNELS, IPC_EVENT, IPC_EVENTS, IPC_INVOKE } from "@shared/ipc/channels";

const channels = new Set<string>(IPC_CHANNELS);
const events = new Set<string>(IPC_EVENTS);

contextBridge.exposeInMainWorld("api", {
  invoke: (channel: string, input?: unknown): Promise<unknown> => {
    if (!channels.has(channel)) return Promise.reject(new Error(`Unknown channel: ${channel}`));
    return ipcRenderer.invoke(IPC_INVOKE, channel, input);
  },

  on: (event: string, listener: (payload: unknown) => void): (() => void) => {
    if (!events.has(event)) throw new Error(`Unknown event: ${event}`);
    const handler = (_: IpcRendererEvent, name: unknown, payload: unknown) => {
      if (name === event) listener(payload);
    };
    ipcRenderer.on(IPC_EVENT, handler);
    return () => ipcRenderer.removeListener(IPC_EVENT, handler);
  },
});
