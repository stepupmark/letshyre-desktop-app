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

export const scorecardQuery = (id: string) =>
  queryOptions({
    queryKey: ["account", "scorecard", id],
    queryFn: () => invoke("scorecards.get", { id }),
    staleTime: 5 * 60_000,
  });
