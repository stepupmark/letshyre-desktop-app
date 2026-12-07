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

// Where each step's back link goes. The first step goes home by leaving setup.
const BACK = {
  authenticated: { to: "authenticated", label: "account.nav.home" },
  security: { to: "authenticated", label: "account.nav.home" },
  permissions: { to: "security", label: "flowSteps.preflight" },
  identity: { to: "permissions", label: "flowSteps.permissions" },
  role: { to: "identity", label: "flowSteps.identity" },
  rules: { to: "role", label: "flowSteps.role" },
} as const satisfies Partial<Record<SessionStep, { to: SessionStep; label: string }>>;

const hasBack = (step: SessionStep): step is keyof typeof BACK => step in BACK;

export const backTarget = (step: SessionStep) => (hasBack(step) ? BACK[step] : null);

export const isIndicatorStep = (id: string): id is IndicatorStepId =>
  INDICATOR_STEPS.some((step) => step.id === id);
