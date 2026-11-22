import { mutationOptions, queryOptions } from "@tanstack/react-query";
import type { TextSize } from "@shared/display/text-size";
import { invoke } from "@/lib/ipc-client";

export const accountKeys = {
  all: ["account"] as const,
  scorecards: () => [...accountKeys.all, "scorecards"] as const,
  scorecard: (id: string) => [...accountKeys.all, "scorecard", id] as const,
  spokenAnswer: (id: string, index: number) =>
    [...accountKeys.scorecard(id), "audio", index] as const,
  textSize: () => [...accountKeys.all, "textSize"] as const,
};

export const textSizeQuery = () =>
  queryOptions({
    queryKey: accountKeys.textSize(),
    queryFn: () => invoke("textSize.get"),
    staleTime: "static",
  });

export const setTextSizeMutation = () =>
  mutationOptions({
    mutationKey: [...accountKeys.textSize(), "set"],
    mutationFn: (size: TextSize) => invoke("textSize.set", size),
  });

export const scorecardsQuery = () =>
  queryOptions({
    queryKey: accountKeys.scorecards(),
    queryFn: () => invoke("scorecards.list"),
    staleTime: 60_000,
  });

// Loaded only when the candidate presses play; the bytes come through main.
export const spokenAnswerQuery = (id: string, index: number) =>
  queryOptions({
    queryKey: accountKeys.spokenAnswer(id, index),
    queryFn: () => invoke("scorecards.audio", { id, index }),
    staleTime: "static",
    gcTime: 5 * 60_000,
    retry: false,
  });

export const scorecardQuery = (id: string) =>
  queryOptions({
    queryKey: accountKeys.scorecard(id),
    queryFn: () => invoke("scorecards.get", { id }),
    staleTime: 5 * 60_000,
  });
