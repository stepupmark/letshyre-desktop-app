import { app } from "electron";
import { DEFAULT_LANGUAGE, LANGUAGE_CODES, type LanguageCode } from "@shared/i18n/languages";
import { loadSettings, saveSettings } from "./settings";

let language: LanguageCode = DEFAULT_LANGUAGE;

const fromSystem = (): LanguageCode => {
  const preferred = app.getPreferredSystemLanguages().map((tag) => tag.split("-")[0]);
  return LANGUAGE_CODES.find((code) => preferred.includes(code)) ?? DEFAULT_LANGUAGE;
};

export const loadLanguage = async (): Promise<void> => {
  language = (await loadSettings()).language ?? fromSystem();
};

export const getLanguage = (): LanguageCode => language;

export const setLanguage = async (next: LanguageCode): Promise<void> => {
  language = next;
  await saveSettings({ language: next });
};
