import { queryOptions } from "@tanstack/react-query";
import { invoke } from "@/lib/ipc-client";

export const rulesQuery = () =>
  queryOptions({ queryKey: ["rules"], queryFn: () => invoke("rules.get"), staleTime: "static" });
