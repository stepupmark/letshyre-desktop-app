import { invoke } from "@/lib/ipc-client";

export const submitVoice = (audio: Uint8Array<ArrayBuffer>, mimeType: string, statement: string) =>
  invoke("identity.submitVoice", { audio, mimeType, statement });

export const submitPhoto = (jpeg: Uint8Array<ArrayBuffer>) =>
  invoke("identity.submitPhoto", { jpeg });
