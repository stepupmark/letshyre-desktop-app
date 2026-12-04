import { queryOptions } from "@tanstack/react-query";
import { invoke } from "@/lib/ipc-client";

export const rulesKeys = { all: ["rules"] as const };

export const rulesQuery = () =>
  queryOptions({
    queryKey: rulesKeys.all,
    queryFn: () => invoke("rules.get"),
    staleTime: "static",
  });
