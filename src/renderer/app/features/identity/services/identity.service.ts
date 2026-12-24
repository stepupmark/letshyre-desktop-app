import type { HeadTurn } from "@shared/setup/setup.schema";
import { invoke } from "@/lib/ipc-client";

export const submitVoice = (
  audio: Uint8Array<ArrayBuffer>,
  mimeType: string,
  statement: string,
  deviceId: string | null,
) => invoke("identity.submitVoice", { audio, mimeType, statement, deviceId });

export const submitPhoto = (
  jpeg: Uint8Array<ArrayBuffer>,
  deviceId: string | null,
  headTurn: HeadTurn,
) => invoke("identity.submitPhoto", { jpeg, deviceId, headTurn });
