import type { IpcHandlers } from "@main/ipc/ipc-router";
import { getTextSize, setTextSize } from "@main/platform/text-size";

export const displayHandlers: Pick<IpcHandlers, "textSize.get" | "textSize.set"> = {
  "textSize.get": async () => getTextSize(),
  "textSize.set": (size) => setTextSize(size),
};
