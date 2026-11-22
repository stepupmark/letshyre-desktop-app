import { mutationOptions } from "@tanstack/react-query";
import { checkGuard, runPreflight } from "./preflight.api";

export const preflightKeys = {
  all: ["preflight"] as const,
  run: () => [...preflightKeys.all, "run"] as const,
  guardCheck: () => [...preflightKeys.all, "guardCheck"] as const,
  closeApps: () => [...preflightKeys.all, "closeApps"] as const,
};

export const runPreflightMutation = () =>
  mutationOptions({ mutationKey: preflightKeys.run(), mutationFn: runPreflight });

export const guardCheckMutation = () =>
  mutationOptions({ mutationKey: preflightKeys.guardCheck(), mutationFn: checkGuard });
