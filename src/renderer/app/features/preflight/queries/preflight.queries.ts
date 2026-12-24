import { queryOptions } from "@tanstack/react-query";
import type { CloseTarget } from "@shared/sentinel/close-plan";
import { getAppIcon } from "../services/preflight.service";

export const preflightKeys = {
  all: ["preflight"] as const,
  run: () => [...preflightKeys.all, "run"] as const,
  guardCheck: () => [...preflightKeys.all, "guardCheck"] as const,
  closeApps: () => [...preflightKeys.all, "closeApps"] as const,
  icon: (target: CloseTarget) => [...preflightKeys.all, "icon", target] as const,
};

export const appIconQuery = (target: CloseTarget) =>
  queryOptions({
    queryKey: preflightKeys.icon(target),
    queryFn: () => getAppIcon(target),
    staleTime: "static",
  });
