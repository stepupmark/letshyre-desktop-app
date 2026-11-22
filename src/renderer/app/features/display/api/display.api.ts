import type { MotionPreference } from "@shared/display/motion";
import type { TextSize } from "@shared/display/text-size";
import { invoke } from "@/lib/ipc-client";

export const getTextSize = () => invoke("textSize.get");
export const setTextSize = (size: TextSize) => invoke("textSize.set", size);
export const getMotionPreference = () => invoke("motion.get");
export const setMotionPreference = (preference: MotionPreference) =>
  invoke("motion.set", preference);
