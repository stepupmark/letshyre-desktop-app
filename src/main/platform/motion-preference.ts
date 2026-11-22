import type { MotionPreference } from "@shared/display/motion";
import { broadcast } from "@main/windows/window-registry";
import { getSettings, saveSettings } from "./settings";

export const getMotionPreference = (): MotionPreference => getSettings().motion ?? "system";

// Every open window follows at once, the interview window included.
export const setMotionPreference = async (next: MotionPreference): Promise<void> => {
  await saveSettings({ motion: next });
  broadcast("motion.changed", { preference: next });
};
