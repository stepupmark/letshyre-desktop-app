import type { IpcHandlers } from "@main/ipc/ipc-router";
import { getLanguage, setLanguage } from "@main/platform/locale";

export const localeHandlers: Pick<IpcHandlers, "locale.get" | "locale.set"> = {
  "locale.get": async () => getLanguage(),
  "locale.set": (language) => setLanguage(language),
};
