// How a desktop violation counts during the interview. Ported from v1's sendViolation and
// the site's electronViolations: high severity ends the interview, medium warns once then
// ends it, and window, display and camera problems are strikes on the normal limit.
export const VIOLATION_CODES = [
  "blocked_app",
  "ai_tool",
  "renamed_app",
  "automation",
  "remote_session",
  "virtual_machine",
  "check_unverified",
  "overlay",
  "hidden_window",
  "suspicious_window",
  "virtual_camera",
  "virtual_audio",
  "external_display",
  "focus_lost",
  "window_minimize",
  "close_attempt",
  "fullscreen_exit",
  "no_face",
  "multiple_faces",
  "phone",
  "device",
  "camera_lost",
  "system_suspend",
  "screen_reader",
  "injected_input",
  "protection_stopped",
  "camera_checks_blocked",
  "camera_frozen",
  "camera_covered",
] as const;

export type ViolationCode = (typeof VIOLATION_CODES)[number];

const HIGH: ReadonlySet<ViolationCode> = new Set([
  "blocked_app",
  "ai_tool",
  "renamed_app",
  "automation",
  "remote_session",
  "virtual_machine",
  "check_unverified",
]);

const MEDIUM: ReadonlySet<ViolationCode> = new Set([
  "overlay",
  "hidden_window",
  "suspicious_window",
  "virtual_camera",
  "virtual_audio",
]);

// The same violation inside this window is one event, not several.
export const VIOLATION_COOLDOWN_MS = 15_000;
// After a strike the candidate gets this long to react before another can land.
export const REACTION_WINDOW_MS = 10_000;

export type ViolationDecision = "terminate" | "strike" | "cooldown";

export type ViolationLedger = {
  lastSeen: ReadonlyMap<ViolationCode, number>;
  counts: ReadonlyMap<ViolationCode, number>;
  lastStrikeAt: number | null;
};

export const emptyLedger: ViolationLedger = {
  lastSeen: new Map(),
  counts: new Map(),
  lastStrikeAt: null,
};

export const admitViolation = (
  ledger: ViolationLedger,
  code: ViolationCode,
  now: number,
): { decision: ViolationDecision; ledger: ViolationLedger } => {
  const seen = ledger.lastSeen.get(code);
  if (seen !== undefined && now - seen < VIOLATION_COOLDOWN_MS)
    return { decision: "cooldown", ledger };

  const count = (ledger.counts.get(code) ?? 0) + 1;
  const recorded = (lastStrikeAt: number | null): ViolationLedger => ({
    lastSeen: new Map(ledger.lastSeen).set(code, now),
    counts: new Map(ledger.counts).set(code, count),
    lastStrikeAt,
  });
  if (HIGH.has(code) || (MEDIUM.has(code) && count >= 2)) {
    return { decision: "terminate", ledger: recorded(ledger.lastStrikeAt) };
  }
  // Held back, not counted: a condition that persists is seen again on the next check.
  if (ledger.lastStrikeAt !== null && now - ledger.lastStrikeAt < REACTION_WINDOW_MS) {
    return { decision: "cooldown", ledger };
  }
  return { decision: "strike", ledger: recorded(now) };
};
