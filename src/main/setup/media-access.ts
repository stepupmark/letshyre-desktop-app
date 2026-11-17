import { desktopCapturer, shell, systemPreferences } from "electron";
import type { MediaAccess } from "@shared/setup/setup.schema";

const isMac = process.platform === "darwin";

export const readMediaAccess = (): MediaAccess => ({
  camera: systemPreferences.getMediaAccessStatus("camera"),
  microphone: systemPreferences.getMediaAccessStatus("microphone"),
  ...(isMac ? { screen: systemPreferences.getMediaAccessStatus("screen") } : {}),
});

export const readScreenAccess = () => ({
  required: isMac,
  granted: !isMac || systemPreferences.getMediaAccessStatus("screen") === "granted",
});

// macOS has no prompt for screen recording. Asking for sources once lists the app in the
// Screen Recording pane, which is then opened; the app must restart after it is allowed.
export const openScreenSettings = async (): Promise<void> => {
  if (!isMac) return;
  await desktopCapturer.getSources({ types: ["screen"] }).catch(() => []);
  await shell.openExternal(
    "x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture",
  );
};

// Only macOS shows its own prompt; Windows answers from its privacy settings.
export const requestMediaAccess = async (): Promise<MediaAccess> => {
  if (process.platform === "darwin") {
    await systemPreferences.askForMediaAccess("camera");
    await systemPreferences.askForMediaAccess("microphone");
  }
  return readMediaAccess();
};
