import { queryOptions } from "@tanstack/react-query";
import { invoke } from "@/lib/ipc-client";

export const dashboardKeys = {
  all: ["dashboard"] as const,
  keystore: () => [...dashboardKeys.all, "keystore"] as const,
  diagnostics: () => [...dashboardKeys.all, "diagnostics"] as const,
  checkup: () => [...dashboardKeys.all, "checkup"] as const,
  practice: () => [...dashboardKeys.all, "practice"] as const,
};

// Whether this computer can keep the sign-in encrypted between launches.
export const keystoreQuery = () =>
  queryOptions({
    queryKey: dashboardKeys.keystore(),
    queryFn: () => invoke("app.keystore"),
    staleTime: "static",
  });
