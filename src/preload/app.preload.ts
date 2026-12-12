import { contextBridge, ipcRenderer, type IpcRendererEvent } from "electron";
import { IPC_CHANNELS, IPC_EVENT, IPC_EVENTS, IPC_INVOKE } from "@shared/ipc/channels";

const channels = new Set<string>(IPC_CHANNELS);
const events = new Set<string>(IPC_EVENTS);

// One IPC listener for every subscription, so a push doesn't run through each one.
const listeners = new Map<string, Set<(payload: unknown) => void>>();
ipcRenderer.on(IPC_EVENT, (_: IpcRendererEvent, name: unknown, payload: unknown) => {
  if (typeof name !== "string") return;
  for (const listener of listeners.get(name) ?? []) listener(payload);
});

contextBridge.exposeInMainWorld("api", {
  invoke: (channel: string, input?: unknown): Promise<unknown> => {
    if (!channels.has(channel)) return Promise.reject(new Error(`Unknown channel: ${channel}`));
    return ipcRenderer.invoke(IPC_INVOKE, channel, input);
  },

  on: (event: string, listener: (payload: unknown) => void): (() => void) => {
    if (!events.has(event)) throw new Error(`Unknown event: ${event}`);
    const set = listeners.get(event) ?? new Set();
    listeners.set(event, set);
    set.add(listener);
    return () => set.delete(listener);
  },
});
