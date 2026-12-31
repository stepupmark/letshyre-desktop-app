import { isAxiosError } from "axios";
import { IpcError } from "@shared/ipc/result";

export const httpStatus = (error: unknown): number | undefined =>
  isAxiosError(error) ? error.response?.status : undefined;

export const isNoReply = (error: unknown): boolean => isAxiosError(error) && !error.response;

export const isTimeout = (error: unknown): boolean =>
  isAxiosError(error) && (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT");

export const isPermanentRefusal = (error: unknown): boolean => {
  const status = httpStatus(error);
  return (
    status !== undefined &&
    status >= 400 &&
    status < 500 &&
    status !== 401 &&
    status !== 408 &&
    status !== 425 &&
    status !== 429
  );
};

export const retryAfterMs = (error: unknown): number => {
  if (!isAxiosError(error)) return 0;
  const header = error.response?.headers["retry-after"];
  if (typeof header !== "string" || !header.trim()) return 0;
  const seconds = Number(header);
  const delay = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(header) - Date.now();
  return Number.isFinite(delay) ? Math.max(0, delay) : 0;
};

const tidy = (text: string) =>
  text
    .replaceAll(/https?:\/\/[^\s"]+/g, "[link]")
    .replaceAll(/\s+/g, " ")
    .slice(0, 300);

// The server's own words, for main.log only. Links are cut because they can carry a signature.
export const serverReason = (error: unknown): string => {
  if (!isAxiosError<unknown>(error) || !error.response)
    return tidy(error instanceof Error ? error.message : String(error));
  const { status, data } = error.response;
  return `${status} ${tidy(typeof data === "string" ? data : (JSON.stringify(data) ?? ""))}`.trim();
};

export const toIpcError = (error: unknown): IpcError => {
  if (error instanceof IpcError) return error;
  if (!isAxiosError(error)) return new IpcError("INTERNAL");
  if (isTimeout(error)) return new IpcError("TIMEOUT");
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
