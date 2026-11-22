import { mutationOptions, queryOptions } from "@tanstack/react-query";
import { invoke } from "@/lib/ipc-client";
import { runCheckup, setPracticeMode } from "./dashboard.api";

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

export const diagnosticsMutation = () =>
  mutationOptions({
    mutationKey: dashboardKeys.diagnostics(),
    mutationFn: () => invoke("app.diagnostics"),
  });

export const checkupMutation = () =>
  mutationOptions({ mutationKey: dashboardKeys.checkup(), mutationFn: runCheckup });

export const practiceModeMutation = () =>
  mutationOptions({ mutationKey: dashboardKeys.practice(), mutationFn: setPracticeMode });
