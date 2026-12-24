import {
  AI_CHEATING_APPS,
  APP_DISPLAY_NAMES,
  BROWSER_APPS,
  CASTING_APPS,
  MEETING_APPS,
  REMOTE_CONTROL_APPS,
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

const REMOTE_CONTROL: ReadonlySet<string> = new Set(REMOTE_CONTROL_APPS.map(displayName));

// By the name shown, so a renamed copy counts too.
export const isRemoteControl = (name: string): boolean => REMOTE_CONTROL.has(name);

// The outermost app bundle in a macOS path, lowercased ("brave browser.app"), so helpers
// inside it count as the app. Null outside a bundle.
export const appBundleOf = (path: string): string | null =>
  path
    .split("/")
    .find((segment) => segment.toLowerCase().endsWith(".app"))
    ?.toLowerCase() ?? null;

// Anything blocked that fits no named card counts as casting or remote control.
export const categoryOf = (image: string): ProcessCategory =>
  PROCESS_CATEGORIES.find(
    (category) => category !== "wireless" && BLOCKLIST[category].includes(image),
  ) ?? "wireless";
