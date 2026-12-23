import { LANGUAGES } from "@shared/i18n/languages";
import type { SessionStep } from "@shared/session/session-machine";

// With a single language there is nothing to choose, so the step is skipped.
export const HAS_LANGUAGE_CHOICE = LANGUAGES.length > 1;

export type IdentityStage = "voice" | "photo" | "result";

// What setup gets ready, in order. Taking the photo and seeing its result are one item.
const ROOM = [
  { id: "language", label: "room.language" },
  { id: "security", label: "room.computer" },
  { id: "permissions", label: "room.devices" },
  { id: "voice", label: "room.voice" },
  { id: "photo", label: "room.photo" },
  { id: "role", label: "room.role" },
  { id: "rules", label: "room.rules" },
] as const;

const SHOWN = HAS_LANGUAGE_CHOICE ? ROOM : ROOM.filter(({ id }) => id !== "language");

export const roomAt = (step: SessionStep, identityStage: IdentityStage | null) => {
  const id =
    step === "authenticated"
      ? "language"
      : step === "identity"
        ? identityStage === "photo" || identityStage === "result"
          ? "photo"
          : "voice"
        : step;
  const current = SHOWN.findIndex((item) => item.id === id);
  return SHOWN.map((item, index) => ({
    ...item,
    state:
      index < current
        ? ("done" as const)
        : index === current
          ? ("current" as const)
          : ("todo" as const),
  }));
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
