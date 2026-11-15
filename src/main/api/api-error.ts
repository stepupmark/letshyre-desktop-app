import { isAxiosError } from "axios";
import { IpcError } from "@shared/ipc/result";

export const toIpcError = (error: unknown): IpcError => {
  if (error instanceof IpcError) return error;
  if (!isAxiosError(error)) return new IpcError("INTERNAL");
  if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") return new IpcError("TIMEOUT");
  const status = error.response?.status;
  if (!status) return new IpcError("NETWORK");
  if (status === 401) return new IpcError("UNAUTHENTICATED");
  if (status >= 500) return new IpcError("SERVER");
  return new IpcError("INTERNAL");
};
