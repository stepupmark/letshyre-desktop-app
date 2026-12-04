export const preflightKeys = {
  all: ["preflight"] as const,
  run: () => [...preflightKeys.all, "run"] as const,
  guardCheck: () => [...preflightKeys.all, "guardCheck"] as const,
  closeApps: () => [...preflightKeys.all, "closeApps"] as const,
};
