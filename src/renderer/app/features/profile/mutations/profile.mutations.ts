import { mutationOptions } from "@tanstack/react-query";
import { openProfileWeb } from "../services/profile.service";
import { profileKeys } from "../queries/profile.queries";

export const openProfileWebMutation = () =>
  mutationOptions({ mutationKey: profileKeys.openWeb(), mutationFn: openProfileWeb });
