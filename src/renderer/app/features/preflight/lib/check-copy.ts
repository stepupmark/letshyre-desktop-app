import type { CheckId } from "@shared/policy/scan.schema";

export const CHECK_COPY = {
  hdmi: {
    title: "preflight.hdmiTitle",
    why: "preflight.hdmiWhy",
    clear: "preflightResults.hdmiClear",
    failing: "preflightResults.hdmiDetected",
  },
  meeting: {
    title: "preflight.meetingTitle",
    why: "preflight.meetingWhy",
    clear: "preflightResults.meetingClear",
    failing: "preflightResults.meetingRunning",
  },
  screen: {
    title: "preflight.screenTitle",
    why: "preflight.screenWhy",
    clear: "preflightResults.screenClear",
    failing: "preflightResults.screenRunning",
  },
  wireless: {
    title: "preflight.wirelessTitle",
    why: "preflight.wirelessWhy",
    clear: "preflightResults.wirelessClear",
    failing: "preflightResults.wirelessRunning",
  },
  browser: {
    title: "preflight.browserTitle",
    why: "preflight.browserWhy",
    clear: "preflightResults.browserClear",
    failing: "preflightResults.browserRunning",
  },
  ai: {
    title: "preflight.aiTitle",
    why: "preflight.aiWhy",
    clear: "preflightResults.aiClear",
    failing: "preflightResults.aiRunning",
  },
  deep: {
    title: "preflightResults.agentTitle",
    why: "preflight.agentWhy",
    clear: "preflightResults.agentClear",
    failing: "preflightResults.agentThreatsDetected",
  },
} as const satisfies Record<CheckId, Record<"title" | "why" | "clear" | "failing", string>>;
