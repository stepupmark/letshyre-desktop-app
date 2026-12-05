import { ipcMain, type IpcMainInvokeEvent } from "electron";
import { IPC_CHANNELS, IPC_INVOKE, type IpcChannel } from "@shared/ipc/channels";
import { contract, type IpcInput, type IpcOutput } from "@shared/ipc/contract";
import { fail, IpcError, ok, type IpcResult } from "@shared/ipc/result";
import type { SessionStep } from "@shared/session/session-machine";
import { record } from "@main/journal/event-journal";
import { logger } from "@main/platform/logger";
import { isTrustedUrl } from "@main/security/trusted-origin";
import { getSession } from "@main/session/session-store";
import { roleOf } from "@main/windows/window-registry";

export type IpcHandlers = {
  [C in IpcChannel]: (input: IpcInput<C>, event: IpcMainInvokeEvent) => Promise<IpcOutput<C>>;
};

const isChannel = (value: unknown): value is IpcChannel =>
  typeof value === "string" && (IPC_CHANNELS as readonly string[]).includes(value);

const isTrustedSender = (event: IpcMainInvokeEvent): boolean => {
  try {
    const frame = event.senderFrame;
    return frame !== null && frame === event.sender.mainFrame && isTrustedUrl(frame.url);
  } catch {
    // Electron may dispose the invoking frame during a window handoff.
    return false;
  }
};

export const registerIpcRouter = (handlers: IpcHandlers): void => {
  ipcMain.handle(
    IPC_INVOKE,
    async (event, channel: unknown, input: unknown): Promise<IpcResult<unknown>> => {
      if (!isTrustedSender(event)) return fail("FORBIDDEN_SENDER");
      if (!isChannel(channel)) return fail("BAD_INPUT");

      const entry = contract[channel];
      const role = roleOf(event.sender);
      if (!role || !(entry.roles as readonly string[]).includes(role)) {
        record({ type: "ipc.forbidden", channel, role: role ?? "none" });
        return fail("FORBIDDEN_SENDER");
      }
      if (!(entry.states as readonly SessionStep[]).includes(getSession().step)) {
        record({ type: "ipc.wrongState", channel, step: getSession().step });
        return fail("WRONG_STATE");
      }

      const parsed = entry.input.safeParse(input);
      if (!parsed.success) return fail("BAD_INPUT");

      try {
        // TypeScript cannot tie this channel's schema to its handler; the schema just validated it.
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion
        return ok(await handlers[channel](parsed.data as never, event));
      } catch (error) {
        if (error instanceof IpcError) return fail(error.code);
        logger.error(`ipc ${channel} failed`, error);
        return fail("INTERNAL");
      }
    },
  );
};
