import type { IpcHandlers } from "@main/ipc/ipc-router";
import type { AppUpdater } from "@main/update/app-updater";

export const createUpdateHandlers = (
  updater: AppUpdater,
  hasUnsentWork: () => boolean,
): Pick<IpcHandlers, "update.get" | "update.install"> => ({
  "update.get": async () => updater.get(),
  "update.install": async () => {
    // The installer closes the app by force, which would lose answers held in memory.
    if (hasUnsentWork()) return { ok: false };
    updater.install();
    return { ok: true };
  },
});
