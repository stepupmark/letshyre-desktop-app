import { isAxiosError } from "axios";
import { IpcError } from "@shared/ipc/result";

export const toIpcError = (error: unknown): IpcError => {
  if (error instanceof IpcError) return error;
  if (!isAxiosError(error)) return new IpcError("INTERNAL");
  if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") return new IpcError("TIMEOUT");
  const status = error.response?.status;
  if (!status) return new IpcError("NETWORK");
  if (status === 401) return new IpcError("UNAUTHENTICATED");
  if (status === 408) return new IpcError("TIMEOUT");
  if (status === 429) return new IpcError("RATE_LIMITED");
  if (status >= 500) return new IpcError("SERVER");
  // The server understood and said no: a reason the candidate can act on, not our bug.
  if (status >= 400) return new IpcError("REJECTED");
  return new IpcError("INTERNAL");
};
