import { queryOptions } from "@tanstack/react-query";
import { invoke } from "@/lib/ipc-client";

export const identityKeys = {
  all: ["identity"] as const,
  progress: () => [...identityKeys.all, "progress"] as const,
  voice: () => [...identityKeys.all, "voice"] as const,
  photo: () => [...identityKeys.all, "photo"] as const,
};

// What main already holds for this setup: a reload resumes from it.
export const identityProgressQuery = () =>
  queryOptions({
    queryKey: identityKeys.progress(),
    queryFn: () => invoke("identity.progress"),
    staleTime: 0,
    retry: false,
    meta: { setup: true },
  });
