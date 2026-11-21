import type { IpcChannel, IpcEvent } from "@shared/ipc/channels";
import {
  contract,
  events,
  type IpcEventPayload,
  type IpcInput,
  type IpcOutput,
} from "@shared/ipc/contract";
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

export function subscribe<E extends IpcEvent>(
  event: E,
  listener: (payload: IpcEventPayload<E>) => void,
): () => void;
export function subscribe(event: IpcEvent, listener: (payload: unknown) => void): () => void {
  return window.api.on(event, (payload) => {
    const parsed = events[event].safeParse(payload);
    if (parsed.success) listener(parsed.data);
  });
}

// For reports nothing waits on: if one fails, the page carries on.
export function invokeQuietly<C extends IpcChannel>(
  channel: C,
  ...args: IpcInput<C> extends void ? [] : [IpcInput<C>]
): void {
  invoke(channel, ...args).catch(() => undefined);
}
