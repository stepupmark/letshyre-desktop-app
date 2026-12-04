import { mutationOptions } from "@tanstack/react-query";
import { invoke } from "@/lib/ipc-client";
import { updateKeys } from "../queries/update.queries";

export const installUpdateMutation = () =>
  mutationOptions({
    mutationKey: updateKeys.install(),
    mutationFn: () => invoke("update.install"),
  });
