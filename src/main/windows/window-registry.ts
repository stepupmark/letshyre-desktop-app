import type { BrowserWindow, WebContents } from "electron";
import { IPC_EVENT, type IpcEvent } from "@shared/ipc/channels";
import type { IpcEventPayload, WindowRole } from "@shared/ipc/contract";

const roles = new Map<number, WindowRole>();
const windows = new Set<BrowserWindow>();

export const registerWindow = (window: BrowserWindow, role: WindowRole): void => {
  const id = window.webContents.id;
  roles.set(id, role);
  windows.add(window);
  window.once("closed", () => {
    roles.delete(id);
    windows.delete(window);
  });
};

export const windowsWithRole = (role: WindowRole): BrowserWindow[] =>
  [...windows].filter(
    (window) => !window.isDestroyed() && roles.get(window.webContents.id) === role,
  );

export const roleOf = (contents: WebContents): WindowRole | undefined => roles.get(contents.id);

export const broadcast = <E extends IpcEvent>(event: E, payload: IpcEventPayload<E>): void => {
  for (const window of windows) {
    if (!window.isDestroyed()) window.webContents.send(IPC_EVENT, event, payload);
  }
};
