import type { IpcHandlers } from "@main/ipc/ipc-router";
import { getMotionPreference, setMotionPreference } from "@main/platform/motion-preference";
import { getTextSize, setTextSize } from "@main/platform/text-size";

type DisplayChannel = "textSize.get" | "textSize.set" | "motion.get" | "motion.set";

export const displayHandlers: Pick<IpcHandlers, DisplayChannel> = {
  "textSize.get": async () => getTextSize(),
  "textSize.set": (size) => setTextSize(size),
  "motion.get": async () => getMotionPreference(),
  "motion.set": (preference) => setMotionPreference(preference),
};
