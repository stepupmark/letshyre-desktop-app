import type { AdvanceResult } from "@shared/setup/setup.schema";

type Refusal = Extract<AdvanceResult, { ok: false }>["refusal"];

// guardBlocked has no message: the guard modal already explains it.
export const REFUSAL_KEYS = {
  noAttempts: "dashboard.attemptsExhausted",
  profileIncomplete: "profileGate.refused",
  preflightStale: "preflightResults.bouncedStale",
  mediaDenied: "perm.startUnavailable",
  identityIncomplete: "identity.recordVoiceFirst",
  roleMissing: "role.roleRequired",
  notAvailable: "rules.startUnavailable",
  updateRequired: "dashboard.updateRequired",
  outOfOrder: "dashboard.startUnavailable",
  guardBlocked: null,
} as const satisfies Record<Refusal, string | null>;
