import { mutationOptions, queryOptions } from "@tanstack/react-query";
import { invoke } from "@/lib/ipc-client";

export const updateKeys = {
  all: ["update"] as const,
  state: () => [...updateKeys.all, "state"] as const,
  install: () => [...updateKeys.all, "install"] as const,
};

// Main pushes every change, so this is read once and then kept current by the event.
export const updateStateQuery = () =>
  queryOptions({
    queryKey: updateKeys.state(),
    queryFn: () => invoke("update.get"),
    staleTime: "static",
  });

export const installUpdateMutation = () =>
  mutationOptions({
    mutationKey: updateKeys.install(),
    mutationFn: () => invoke("update.install"),
  });
