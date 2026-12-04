import { mutationOptions } from "@tanstack/react-query";
import { invoke } from "@/lib/ipc-client";
import { runCheckup, setPracticeMode } from "../services/dashboard.service";
import { dashboardKeys } from "../queries/dashboard.queries";

export const diagnosticsMutation = () =>
  mutationOptions({
    mutationKey: dashboardKeys.diagnostics(),
    mutationFn: () => invoke("app.diagnostics"),
  });

export const checkupMutation = () =>
  mutationOptions({ mutationKey: dashboardKeys.checkup(), mutationFn: runCheckup });

export const practiceModeMutation = () =>
  mutationOptions({ mutationKey: dashboardKeys.practice(), mutationFn: setPracticeMode });
