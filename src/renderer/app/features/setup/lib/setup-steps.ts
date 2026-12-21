import { LANGUAGES } from "@shared/i18n/languages";
import type { SessionStep } from "@shared/session/session-machine";

// With a single language there is nothing to choose, so the step is skipped.
export const HAS_LANGUAGE_CHOICE = LANGUAGES.length > 1;

export type IdentityStage = "voice" | "photo" | "result";

// The identity step counts as its three stages, so the counter matches the page on screen.
// Language and the security check come before the six counted steps.
const ALL_STAGES = [
  { id: "language", label: "flowSteps.short.language", counted: false },
  { id: "security", label: "flowSteps.preflight", counted: false },
  { id: "permissions", label: "flowSteps.short.permissions", counted: true },
  { id: "voice", label: "flowSteps.short.voice", counted: true },
  { id: "photo", label: "flowSteps.short.photo", counted: true },
  { id: "result", label: "flowSteps.short.result", counted: true },
  { id: "role", label: "flowSteps.short.role", counted: true },
  { id: "rules", label: "flowSteps.short.rules", counted: true },
] as const satisfies readonly {
  id: SessionStep | IdentityStage | "language";
  label: string;
  counted: boolean;
}[];

export type IndicatorStageId = (typeof ALL_STAGES)[number]["id"];

export const INDICATOR_STAGES = HAS_LANGUAGE_CHOICE
  ? ALL_STAGES
  : ALL_STAGES.filter((stage) => stage.id !== "language");

export const COUNTED_STAGES = ALL_STAGES.filter((stage) => stage.counted);

export const indicatorStage = (
  step: SessionStep,
  identityStage: IdentityStage | null,
): IndicatorStageId | null => {
  const id =
    step === "authenticated" ? "language" : step === "identity" ? (identityStage ?? "voice") : step;
  return INDICATOR_STAGES.find((stage) => stage.id === id)?.id ?? null;
};

// Where each step's back button goes. The first step goes home by leaving setup.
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
