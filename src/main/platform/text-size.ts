import type { BrowserWindow } from "electron";
import { ZOOM_FOR, type TextSize } from "@shared/display/text-size";
import { windowsWithRole } from "@main/windows/window-registry";
import { getSettings, saveSettings } from "./settings";

export const getTextSize = (): TextSize => getSettings().textSize ?? "default";

const apply = (window: BrowserWindow): void => {
  if (!window.isDestroyed()) window.webContents.setZoomFactor(ZOOM_FOR[getTextSize()]);
};

// Each load resets the zoom, so it is set again whenever the page loads.
export const followTextSize = (window: BrowserWindow): void => {
  window.webContents.on("did-finish-load", () => apply(window));
  apply(window);
};

export const setTextSize = async (next: TextSize): Promise<void> => {
  await saveSettings({ textSize: next });
  for (const window of [...windowsWithRole("setup"), ...windowsWithRole("interview")])
    apply(window);
};
