import { z } from "zod";

export const IPC_ERROR_CODES = [
  "BAD_INPUT",
  "FORBIDDEN_SENDER",
  "WRONG_STATE",
  "UNAUTHENTICATED",
  "NETWORK",
  "TIMEOUT",
  "SERVER",
  "REJECTED",
  "RATE_LIMITED",
  "INTERNAL",
] as const;

export type IpcErrorCode = (typeof IPC_ERROR_CODES)[number];

export const ipcResultSchema = z.discriminatedUnion("ok", [
  z.strictObject({ ok: z.literal(true), data: z.unknown() }),
  z.strictObject({
    ok: z.literal(false),
    error: z.strictObject({ code: z.enum(IPC_ERROR_CODES) }),
  }),
]);

export type IpcResult<T> = { ok: true; data: T } | { ok: false; error: { code: IpcErrorCode } };

export const ok = <T>(data: T): IpcResult<T> => ({ ok: true, data });

export const fail = (code: IpcErrorCode): IpcResult<never> => ({ ok: false, error: { code } });

// Thrown by handlers to return a specific code instead of INTERNAL.
export class IpcError extends Error {
  readonly code: IpcErrorCode;

  constructor(code: IpcErrorCode) {
    super(code);
    this.name = "IpcError";
    this.code = code;
  }
}
