import {
  Bot,
  CircleDot,
  EyeOff,
  Globe,
  Monitor,
  MonitorSmartphone,
  Video,
  type LucideIcon,
} from "lucide-react";
import type { CheckId } from "@shared/policy/scan.schema";

export const CHECK_COPY = {
  hdmi: {
    title: "preflight.hdmiTitle",
    why: "preflight.hdmiWhy",
    clear: "preflightResults.hdmiClear",
  },
  meeting: {
    title: "preflight.meetingTitle",
    why: "preflight.meetingWhy",
    clear: "preflightResults.meetingClear",
  },
  screen: {
    title: "preflight.screenTitle",
    why: "preflight.screenWhy",
    clear: "preflightResults.screenClear",
  },
  wireless: {
    title: "preflight.wirelessTitle",
    why: "preflight.wirelessWhy",
    clear: "preflightResults.wirelessClear",
  },
  browser: {
    title: "preflight.browserTitle",
    why: "preflight.browserWhy",
    clear: "preflightResults.browserClear",
  },
  ai: {
    title: "preflight.aiTitle",
    why: "preflight.aiWhy",
    clear: "preflightResults.aiClear",
  },
  deep: {
    title: "preflight.agentTitle",
    why: "preflight.agentWhy",
    clear: "preflightResults.agentClear",
  },
} as const satisfies Record<CheckId, Record<"title" | "why" | "clear", string>>;

// The order the candidate reads them in.
export const SHOWN_CHECKS: readonly { id: CheckId; icon: LucideIcon }[] = [
  { id: "hdmi", icon: Monitor },
  { id: "browser", icon: Globe },
  { id: "meeting", icon: Video },
  { id: "screen", icon: CircleDot },
  { id: "wireless", icon: MonitorSmartphone },
  { id: "ai", icon: Bot },
  { id: "deep", icon: EyeOff },
];
