import { queryOptions } from "@tanstack/react-query";
import type { RoleChoice } from "@shared/setup/setup.schema";
import { invoke } from "@/lib/ipc-client";

export const lookupRole = (role: string) => invoke("role.lookup", role);

export const chooseRole = (choice: RoleChoice) => invoke("role.choose", choice);

export const rolePolicyQuery = () =>
  queryOptions({
    queryKey: ["role", "policy"],
    queryFn: () => invoke("role.policy"),
    staleTime: "static",
  });
