import {
  AI_CHEATING_APPS,
  APP_DISPLAY_NAMES,
  BROWSER_APPS,
  CASTING_APPS,
  MEETING_APPS,
  SCREEN_SHARING_APPS,
} from "./app-list";

export const PROCESS_CATEGORIES = ["meeting", "screen", "wireless", "browser", "ai"] as const;

export type ProcessCategory = (typeof PROCESS_CATEGORIES)[number];

export const BLOCKLIST: Readonly<Record<ProcessCategory, readonly string[]>> = {
  meeting: MEETING_APPS,
  screen: SCREEN_SHARING_APPS,
  wireless: CASTING_APPS,
  browser: BROWSER_APPS,
  ai: AI_CHEATING_APPS,
};

export const ALL_BLOCKED: readonly string[] = [...new Set(Object.values(BLOCKLIST).flat())];

export const displayName = (image: string): string => APP_DISPLAY_NAMES[image] ?? image;

// Anything blocked that fits no named card counts as casting or remote control.
export const categoryOf = (image: string): ProcessCategory =>
  PROCESS_CATEGORIES.find(
    (category) => category !== "wireless" && BLOCKLIST[category].includes(image),
  ) ?? "wireless";
