import { app } from "electron";
import { APP_ORIGIN } from "./app-protocol";
import { isSameOrigin } from "./same-origin";

export const rendererOrigin = (): string => {
  const devUrl = app.isPackaged ? undefined : process.env["ELECTRON_RENDERER_URL"];
  return devUrl ? new URL(devUrl).origin : APP_ORIGIN;
};

export const isTrustedUrl = (url: string): boolean => isSameOrigin(url, rendererOrigin());
