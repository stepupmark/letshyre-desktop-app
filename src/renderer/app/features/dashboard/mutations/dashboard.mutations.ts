import { mutationOptions } from "@tanstack/react-query";
import { runCheckup, setPracticeMode } from "../services/dashboard.service";
import { dashboardKeys } from "../queries/dashboard.queries";

export const checkupMutation = () =>
  mutationOptions({ mutationKey: dashboardKeys.checkup(), mutationFn: runCheckup });

export const practiceModeMutation = () =>
  mutationOptions({ mutationKey: dashboardKeys.practice(), mutationFn: setPracticeMode });
