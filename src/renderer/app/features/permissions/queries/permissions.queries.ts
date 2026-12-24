import { queryOptions } from "@tanstack/react-query";
import { invoke } from "@/lib/ipc-client";

export const permissionsKeys = {
  all: ["permissions"] as const,
  screen: () => [...permissionsKeys.all, "screen"] as const,
  wifi: () => [...permissionsKeys.all, "wifi"] as const,
  openLocationSettings: () => [...permissionsKeys.all, "openLocationSettings"] as const,
  openScreenSettings: () => [...permissionsKeys.all, "openScreenSettings"] as const,
};

// macOS Screen Recording access, which has no prompt of its own.
export const screenAccessQuery = () =>
  queryOptions({ queryKey: permissionsKeys.screen(), queryFn: () => invoke("permissions.screen") });

// Asked again when the candidate comes back from Windows' settings.
export const wifiAccessQuery = () =>
  queryOptions({
    queryKey: permissionsKeys.wifi(),
    queryFn: () => invoke("permissions.wifi"),
    staleTime: 0,
    refetchOnWindowFocus: "always",
  });
