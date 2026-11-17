import { queryOptions } from "@tanstack/react-query";
import { invoke } from "@/lib/ipc-client";

export const submitVoice = (
  audio: Uint8Array<ArrayBuffer>,
  mimeType: string,
  statement: string,
  deviceId: string | null,
) => invoke("identity.submitVoice", { audio, mimeType, statement, deviceId });

export const submitPhoto = (jpeg: Uint8Array<ArrayBuffer>, deviceId: string | null) =>
  invoke("identity.submitPhoto", { jpeg, deviceId });

// What main already holds for this setup: a reload resumes from it.
export const identityProgressQuery = () =>
  queryOptions({
    queryKey: ["identity", "progress"],
    queryFn: () => invoke("identity.progress"),
    staleTime: 0,
    retry: false,
  });
