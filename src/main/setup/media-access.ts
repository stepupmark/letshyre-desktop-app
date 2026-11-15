import { systemPreferences } from "electron";
import type { MediaAccess } from "@shared/setup/setup.schema";

export const readMediaAccess = (): MediaAccess => ({
  camera: systemPreferences.getMediaAccessStatus("camera"),
  microphone: systemPreferences.getMediaAccessStatus("microphone"),
});

// Only macOS shows its own prompt; Windows answers from its privacy settings.
export const requestMediaAccess = async (): Promise<MediaAccess> => {
  if (process.platform === "darwin") {
    await systemPreferences.askForMediaAccess("camera");
    await systemPreferences.askForMediaAccess("microphone");
  }
  return readMediaAccess();
};
