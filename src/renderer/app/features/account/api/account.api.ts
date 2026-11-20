import { queryOptions } from "@tanstack/react-query";
import { invoke } from "@/lib/ipc-client";

export const fullProfileQuery = () =>
  queryOptions({
    queryKey: ["account", "profile"],
    queryFn: () => invoke("account.profile"),
    staleTime: 60_000,
  });

export const scorecardsQuery = () =>
  queryOptions({
    queryKey: ["account", "scorecards"],
    queryFn: () => invoke("scorecards.list"),
    staleTime: 60_000,
  });

// Loaded only when the candidate presses play; the bytes come through main.
export const spokenAnswerQuery = (id: string, index: number) =>
  queryOptions({
    queryKey: ["account", "scorecard", id, "audio", index],
    queryFn: () => invoke("scorecards.audio", { id, index }),
    staleTime: "static",
    gcTime: 5 * 60_000,
    retry: false,
  });

export const scorecardQuery = (id: string) =>
  queryOptions({
    queryKey: ["account", "scorecard", id],
    queryFn: () => invoke("scorecards.get", { id }),
    staleTime: 5 * 60_000,
  });
