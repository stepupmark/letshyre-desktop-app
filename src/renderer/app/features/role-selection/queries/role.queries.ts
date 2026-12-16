import { queryOptions } from "@tanstack/react-query";
import { currentRole, lookupRole } from "../services/role.service";

export const roleKeys = {
  all: ["role"] as const,
  lookup: () => [...roleKeys.all, "lookup"] as const,
  choose: () => [...roleKeys.all, "choose"] as const,
  current: () => [...roleKeys.all, "current"] as const,
};

// What main holds from an earlier visit, so coming back from the rules keeps it.
export const currentRoleQuery = () =>
  queryOptions({
    queryKey: roleKeys.current(),
    queryFn: currentRole,
    staleTime: 0,
    retry: false,
    meta: { setup: true },
  });

export const assignedSkillsQuery = (role: string) =>
  queryOptions({
    queryKey: [...roleKeys.lookup(), role],
    queryFn: () => lookupRole(role),
    staleTime: 5 * 60_000,
    retry: false,
  });
