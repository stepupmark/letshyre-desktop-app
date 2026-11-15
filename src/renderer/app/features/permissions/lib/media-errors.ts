export type MediaErrorKey =
  "perm.errorBlocked" | "perm.errorNoDevice" | "perm.errorInUse" | "perm.errorGeneric";

export const mediaErrorKey = (error: unknown): MediaErrorKey => {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "perm.errorBlocked";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "perm.errorNoDevice";
  if (name === "NotReadableError" || name === "AbortError") return "perm.errorInUse";
  return "perm.errorGeneric";
};
