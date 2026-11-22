import { app } from "electron";
import type { IpcHandlers } from "@main/ipc/ipc-router";
import { record } from "@main/journal/event-journal";
import {
  copyDiagnostics,
  keystoreAvailable,
  openPrivacyNotice,
  removeLocalData,
} from "@main/support/support";

type AppChannel =
  | "app.info"
  | "app.diagnostics"
  | "app.keystore"
  | "app.privacy"
  | "app.removeLocalData"
  | "app.reportError";

export const appHandlers: Pick<IpcHandlers, AppChannel> = {
  "app.diagnostics": () => copyDiagnostics(),
  "app.keystore": () => keystoreAvailable(),
  "app.privacy": () => openPrivacyNotice(),
  "app.removeLocalData": () => removeLocalData(),
  "app.reportError": async (input) => record({ type: "renderer.error", ...input }),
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
