import { mutationOptions, queryOptions } from "@tanstack/react-query";
import { invoke } from "@/lib/ipc-client";
import { chooseRole, lookupRole } from "./role.api";

export const roleKeys = {
  all: ["role"] as const,
  policy: () => [...roleKeys.all, "policy"] as const,
  lookup: () => [...roleKeys.all, "lookup"] as const,
  choose: () => [...roleKeys.all, "choose"] as const,
};

export const rolePolicyQuery = () =>
  queryOptions({
    queryKey: roleKeys.policy(),
    queryFn: () => invoke("role.policy"),
    staleTime: "static",
  });

export const lookupRoleMutation = () =>
  mutationOptions({ mutationKey: roleKeys.lookup(), mutationFn: lookupRole });

export const chooseRoleMutation = () =>
  mutationOptions({ mutationKey: roleKeys.choose(), mutationFn: chooseRole });
