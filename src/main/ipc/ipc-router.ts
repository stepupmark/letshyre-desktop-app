import { ipcMain, type IpcMainInvokeEvent } from "electron";
import { IPC_CHANNELS, IPC_INVOKE, type IpcChannel } from "@shared/ipc/channels";
import { contract, type IpcInput, type IpcOutput } from "@shared/ipc/contract";
import { fail, ok, type IpcResult } from "@shared/ipc/result";
import { isTrustedUrl } from "@main/security/trusted-origin";
import { logger } from "@main/platform/logger";

export type IpcHandlers = {
  [C in IpcChannel]: (input: IpcInput<C>, event: IpcMainInvokeEvent) => Promise<IpcOutput<C>>;
};

const isChannel = (value: unknown): value is IpcChannel =>
  typeof value === "string" && (IPC_CHANNELS as readonly string[]).includes(value);

export const registerIpcRouter = (handlers: IpcHandlers): void => {
  ipcMain.handle(
    IPC_INVOKE,
    async (event, channel: unknown, input: unknown): Promise<IpcResult<unknown>> => {
      const senderUrl = event.senderFrame?.url;
      if (!senderUrl || !isTrustedUrl(senderUrl)) return fail("FORBIDDEN_SENDER");
      if (!isChannel(channel)) return fail("BAD_INPUT");

      const parsed = contract[channel].input.safeParse(input);
      if (!parsed.success) return fail("BAD_INPUT");

      try {
        return ok(await handlers[channel](parsed.data, event));
      } catch (error) {
        logger.error(`ipc ${channel} failed`, error);
        return fail("INTERNAL");
      }
    },
  );
};
