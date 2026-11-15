import type { IpcHandlers } from "@main/ipc/ipc-router";
import type { AppUpdater } from "@main/update/app-updater";

export const createUpdateHandlers = (
  updater: AppUpdater,
): Pick<IpcHandlers, "update.get" | "update.install"> => ({
  "update.get": async () => updater.get(),
  "update.install": async () => updater.install(),
});
