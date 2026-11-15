import type { IpcChannel } from "@shared/ipc/channels";
import { contract, type IpcInput, type IpcOutput } from "@shared/ipc/contract";
import { ipcResultSchema, type IpcErrorCode } from "@shared/ipc/result";

export class AppError extends Error {
  readonly code: IpcErrorCode;

  constructor(code: IpcErrorCode) {
    super(code);
    this.name = "AppError";
    this.code = code;
  }
}

export function invoke<C extends IpcChannel>(
  channel: C,
  ...args: IpcInput<C> extends void ? [] : [IpcInput<C>]
): Promise<IpcOutput<C>>;
export async function invoke(channel: IpcChannel, input?: unknown): Promise<unknown> {
  const result = ipcResultSchema.parse(await window.api.invoke(channel, input));
  if (!result.ok) throw new AppError(result.error.code);
  return contract[channel].output.parse(result.data);
}
