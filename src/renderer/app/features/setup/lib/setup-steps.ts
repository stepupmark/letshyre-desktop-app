import { LANGUAGES } from "@shared/i18n/languages";
import type { SessionStep } from "@shared/session/session-machine";

// With a single language there is nothing to choose, so the step is skipped.
export const HAS_LANGUAGE_CHOICE = LANGUAGES.length > 1;

export type IdentityStage = "voice" | "photo" | "result";

// The steps in the bar. Taking the photo and seeing its result are one step.
const STEPS = [
  { id: "language", label: "steps.language" },
  { id: "security", label: "steps.computer" },
  { id: "permissions", label: "steps.devices" },
  { id: "voice", label: "steps.voice" },
  { id: "photo", label: "steps.photo" },
  { id: "role", label: "steps.role" },
  { id: "rules", label: "steps.rules" },
] as const;

const SHOWN = HAS_LANGUAGE_CHOICE ? STEPS : STEPS.filter(({ id }) => id !== "language");

export const stepsAt = (step: SessionStep, identityStage: IdentityStage | null) => {
  const id =
    step === "authenticated"
      ? "language"
      : step === "identity"
        ? identityStage === "photo" || identityStage === "result"
          ? "photo"
          : "voice"
        : step;
  return { steps: SHOWN, current: SHOWN.findIndex((item) => item.id === id) };
};

// Where each step's back button goes. The first step goes home by leaving setup.
const BACK = {
  authenticated: { to: "authenticated", label: "account.nav.home" },
  security: { to: "authenticated", label: "account.nav.home" },
  permissions: { to: "security", label: "steps.computer" },
  identity: { to: "permissions", label: "steps.devices" },
  role: { to: "identity", label: "steps.photo" },
  rules: { to: "role", label: "steps.role" },
} as const satisfies Partial<Record<SessionStep, { to: SessionStep; label: string }>>;

const hasBack = (step: SessionStep): step is keyof typeof BACK => step in BACK;

export const backTarget = (step: SessionStep) => (hasBack(step) ? BACK[step] : null);
