import { AppError } from "@/lib/ipc-client";

type Fallback = "identity.voiceSubmitFailed" | "identity.faceVerificationFailed";

export const submitErrorKey = (error: unknown, fallback: Fallback) => {
  if (!(error instanceof AppError)) return fallback;
  if (error.code === "UNAUTHENTICATED") return "identity.sessionExpired";
  if (error.code === "NETWORK" || error.code === "TIMEOUT") return "identity.networkError";
  return fallback;
};
