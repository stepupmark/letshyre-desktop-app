import { LANGUAGES } from "@shared/i18n/languages";
import type { SessionStep } from "@shared/session/session-machine";

// With a single language there is nothing to choose, so the step is skipped.
export const HAS_LANGUAGE_CHOICE = LANGUAGES.length > 1;

// The steps shown in the indicator. Language has no session step of its own.
const ALL_STEPS = [
  { id: "language", label: "flowSteps.language" },
  { id: "security", label: "flowSteps.preflight" },
  { id: "permissions", label: "flowSteps.permissions" },
  { id: "identity", label: "flowSteps.identity" },
  { id: "role", label: "flowSteps.role" },
  { id: "rules", label: "flowSteps.rules" },
] as const satisfies readonly { id: SessionStep | "language"; label: string }[];

export type IndicatorStepId = (typeof ALL_STEPS)[number]["id"];

export const INDICATOR_STEPS = HAS_LANGUAGE_CHOICE
  ? ALL_STEPS
  : ALL_STEPS.filter((step) => step.id !== "language");

export const isIndicatorStep = (id: string): id is IndicatorStepId =>
  INDICATOR_STEPS.some((step) => step.id === id);
