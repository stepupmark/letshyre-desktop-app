import { AppError } from "@/lib/ipc-client";

type RoleErrorKey =
  | "role.roleProcessFailed"
  | "role.sessionExpired"
  | "role.networkError"
  | "role.tooManyRequests"
  | "role.assignedOnly";

export const roleErrorKey = (error: unknown): RoleErrorKey => {
  if (!(error instanceof AppError)) return "role.roleProcessFailed";
  if (error.code === "UNAUTHENTICATED") return "role.sessionExpired";
  if (error.code === "NETWORK" || error.code === "TIMEOUT") return "role.networkError";
  if (error.code === "RATE_LIMITED") return "role.tooManyRequests";
  if (error.code === "REJECTED") return "role.assignedOnly";
  return "role.roleProcessFailed";
};

export type RoleInputError = "role.roleRequired" | "role.invalidRole";
