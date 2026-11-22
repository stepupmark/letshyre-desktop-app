import { mutationOptions, queryOptions } from "@tanstack/react-query";
import { invoke } from "@/lib/ipc-client";

export const permissionsKeys = {
  all: ["permissions"] as const,
  screen: () => [...permissionsKeys.all, "screen"] as const,
  openScreenSettings: () => [...permissionsKeys.all, "openScreenSettings"] as const,
};

// macOS Screen Recording access, which has no prompt of its own.
export const screenAccessQuery = () =>
  queryOptions({ queryKey: permissionsKeys.screen(), queryFn: () => invoke("permissions.screen") });

export const openScreenSettingsMutation = () =>
  mutationOptions({
    mutationKey: permissionsKeys.openScreenSettings(),
    mutationFn: () => invoke("permissions.openScreenSettings"),
  });
