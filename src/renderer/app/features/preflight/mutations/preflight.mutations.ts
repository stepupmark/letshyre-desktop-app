import { mutationOptions } from "@tanstack/react-query";
import { checkGuard, runPreflight } from "../services/preflight.service";
import { preflightKeys } from "../queries/preflight.queries";

export const runPreflightMutation = () =>
  mutationOptions({ mutationKey: preflightKeys.run(), mutationFn: runPreflight });

export const guardCheckMutation = () =>
  mutationOptions({ mutationKey: preflightKeys.guardCheck(), mutationFn: checkGuard });
