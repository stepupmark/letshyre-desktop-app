import { queryOptions } from "@tanstack/react-query";
import { getMotionPreference, getTextSize } from "../services/display.service";

export const displayKeys = {
  all: ["display"] as const,
  textSize: () => [...displayKeys.all, "textSize"] as const,
  motion: () => [...displayKeys.all, "motion"] as const,
};

export const textSizeQuery = () =>
  queryOptions({ queryKey: displayKeys.textSize(), queryFn: getTextSize, staleTime: "static" });

// Main pushes changes (motion.changed), so this never goes stale on its own.
export const motionQuery = () =>
  queryOptions({
    queryKey: displayKeys.motion(),
    queryFn: getMotionPreference,
    staleTime: "static",
  });
