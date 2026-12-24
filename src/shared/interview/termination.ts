// Stable codes, not prose: they drive the copy, the policy and what the backend is told.
export const TERMINATION_REASONS = [
  "violation_limit",
  "face_mismatch",
  // No longer given; submissions saved by an older version may still carry it.
  "network_disconnects",
  "time_expired",
  "electron_security",
  "candidate_exit",
  "renderer_crash",
  "system_shutdown",
  "question_unavailable",
] as const;

export type TerminationReason = (typeof TERMINATION_REASONS)[number];

// "pending": saved on this computer because the server did not take it yet.
export const END_REASONS = [
  "completed",
  "auto-submitted",
  "terminated",
  "expired",
  "pending",
] as const;

export type EndReason = (typeof END_REASONS)[number];

// Reasons that mean the candidate broke a rule, as opposed to running out of time or network.
const PUNITIVE: ReadonlySet<TerminationReason> = new Set([
  "violation_limit",
  "face_mismatch",
  "electron_security",
]);

export const toEndReason = (reason: TerminationReason, serverTerminated = false): EndReason => {
  if (serverTerminated || PUNITIVE.has(reason)) return "terminated";
  return reason === "time_expired" ? "expired" : "auto-submitted";
};
