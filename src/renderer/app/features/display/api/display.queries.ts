import { mutationOptions, queryOptions } from "@tanstack/react-query";
import { getMotionPreference, getTextSize, setMotionPreference, setTextSize } from "./display.api";

export const displayKeys = {
  all: ["display"] as const,
  textSize: () => [...displayKeys.all, "textSize"] as const,
  motion: () => [...displayKeys.all, "motion"] as const,
};

export const textSizeQuery = () =>
  queryOptions({ queryKey: displayKeys.textSize(), queryFn: getTextSize, staleTime: "static" });

export const setTextSizeMutation = () =>
  mutationOptions({ mutationKey: [...displayKeys.textSize(), "set"], mutationFn: setTextSize });

// Main pushes changes (motion.changed), so this never goes stale on its own.
export const motionQuery = () =>
  queryOptions({
    queryKey: displayKeys.motion(),
    queryFn: getMotionPreference,
    staleTime: "static",
  });

export const setMotionMutation = () =>
  mutationOptions({
    mutationKey: [...displayKeys.motion(), "set"],
    mutationFn: setMotionPreference,
  });
