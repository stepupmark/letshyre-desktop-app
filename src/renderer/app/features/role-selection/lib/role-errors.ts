import { AppError } from "@/lib/ipc-client";

export const roleErrorKey = (error: unknown) => {
  if (!(error instanceof AppError)) return "role.roleProcessFailed";
  if (error.code === "UNAUTHENTICATED") return "role.sessionExpired";
  if (error.code === "NETWORK" || error.code === "TIMEOUT") return "role.networkError";
  return "role.roleProcessFailed";
};
