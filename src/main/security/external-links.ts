import { shell } from "electron";
import { getConfig } from "@main/config/app-config";

// Callers name a target instead of passing a URL, so nothing the renderer sends can be opened.
const TARGETS = {
  privacyNotice: () => getConfig().privacyUrl,
  profileWeb: () => "https://app.letshyre.ai",
  macScreenSettings: () =>
    process.platform === "darwin"
      ? "x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture"
      : undefined,
  windowsLocationSettings: () =>
    process.platform === "win32" ? "ms-settings:privacy-location" : undefined,
} satisfies Record<string, () => string | undefined>;

export type ExternalTarget = keyof typeof TARGETS;

export const openExternal = async (target: ExternalTarget): Promise<void> => {
  const url = TARGETS[target]();
  if (url) await shell.openExternal(url);
};
