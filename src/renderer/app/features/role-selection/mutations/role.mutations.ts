import { mutationOptions } from "@tanstack/react-query";
import { chooseRole, lookupRole } from "../services/role.service";
import { roleKeys } from "../queries/role.queries";

export const lookupRoleMutation = () =>
  mutationOptions({
    mutationKey: roleKeys.lookup(),
    mutationFn: lookupRole,
  });

export const chooseRoleMutation = () =>
  mutationOptions({ mutationKey: roleKeys.choose(), mutationFn: chooseRole });
