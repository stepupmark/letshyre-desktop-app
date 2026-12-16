import type { BackStep, SessionStep, SetupStep } from "@shared/session/session-machine";
import type { LanguageCode } from "@shared/i18n/languages";
import { invoke } from "@/lib/ipc-client";

export const advanceTo = (to: SessionStep) => invoke("session.advance", { to });

export const leaveSetup = (from: SetupStep) => invoke("session.leave", { from });

export const stepBack = (from: BackStep) => invoke("session.back", { from });

export const setLanguage = (code: LanguageCode) => invoke("locale.set", code);
