import { queryOptions } from "@tanstack/react-query";
import { lookupRole } from "../services/role.service";

export const roleKeys = {
  all: ["role"] as const,
  lookup: () => [...roleKeys.all, "lookup"] as const,
  choose: () => [...roleKeys.all, "choose"] as const,
};

export const assignedSkillsQuery = (role: string) =>
  queryOptions({
    queryKey: [...roleKeys.lookup(), role],
    queryFn: () => lookupRole(role),
    staleTime: 5 * 60_000,
    retry: false,
  });
