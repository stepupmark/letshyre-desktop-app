import { mutationOptions } from "@tanstack/react-query";
import { advanceTo, leaveSetup } from "../api/setup.api";

export const setupKeys = { all: ["setup"] as const };

export const advanceMutation = () =>
  mutationOptions({ mutationKey: [...setupKeys.all, "advance"], mutationFn: advanceTo });

export const leaveMutation = () =>
  mutationOptions({ mutationKey: [...setupKeys.all, "leave"], mutationFn: leaveSetup });
