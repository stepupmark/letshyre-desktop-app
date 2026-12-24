import { mutationOptions } from "@tanstack/react-query";
import { invoke } from "@/lib/ipc-client";
import { permissionsKeys } from "../queries/permissions.queries";

export const openScreenSettingsMutation = () =>
  mutationOptions({
    mutationKey: permissionsKeys.openScreenSettings(),
    mutationFn: () => invoke("permissions.openScreenSettings"),
  });

export const openLocationSettingsMutation = () =>
  mutationOptions({
    mutationKey: permissionsKeys.openLocationSettings(),
    mutationFn: () => invoke("permissions.openLocationSettings"),
  });
