import { app } from "electron";
import type { IpcHandlers } from "@main/ipc/ipc-router";

export const appHandlers: Pick<IpcHandlers, "app.info"> = {
  "app.info": async () => ({
    name: app.getName(),
    version: app.getVersion(),
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
    platform: process.platform,
    arch: process.arch,
    isPackaged: app.isPackaged,
  }),
};
