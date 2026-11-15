import type { SessionStep } from "@shared/session/session-machine";

// The steps shown in the indicator. Language has no session step of its own.
export const INDICATOR_STEPS = [
  { id: "language", label: "flowSteps.language" },
  { id: "security", label: "flowSteps.preflight" },
  { id: "permissions", label: "flowSteps.permissions" },
  { id: "identity", label: "flowSteps.identity" },
  { id: "role", label: "flowSteps.role" },
  { id: "rules", label: "flowSteps.rules" },
] as const satisfies readonly { id: SessionStep | "language"; label: string }[];

export type IndicatorStepId = (typeof INDICATOR_STEPS)[number]["id"];

export const isIndicatorStep = (id: string): id is IndicatorStepId =>
  INDICATOR_STEPS.some((step) => step.id === id);
