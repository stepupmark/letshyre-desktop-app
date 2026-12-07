import type { SessionStep } from "@shared/session/session-machine";
import type { LanguageCode } from "@shared/i18n/languages";
import { invoke } from "@/lib/ipc-client";

export const advanceTo = (to: SessionStep) => invoke("session.advance", { to });

export const leaveSetup = () => invoke("session.leave");

export const stepBack = () => invoke("session.back");

export const setLanguage = (code: LanguageCode) => invoke("locale.set", code);
