import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { app } from "electron";
import { z } from "zod";
import { DEFAULT_LANGUAGE, LANGUAGE_CODES, type LanguageCode } from "@shared/i18n/languages";

const settingsSchema = z.object({ language: z.enum(LANGUAGE_CODES) });

let language: LanguageCode = DEFAULT_LANGUAGE;

const settingsPath = () => join(app.getPath("userData"), "settings.json");

const fromSystem = (): LanguageCode => {
  const preferred = app.getPreferredSystemLanguages().map((tag) => tag.split("-")[0]);
  return LANGUAGE_CODES.find((code) => preferred.includes(code)) ?? DEFAULT_LANGUAGE;
};

export const loadLanguage = async (): Promise<void> => {
  try {
    const parsed = settingsSchema.safeParse(JSON.parse(await readFile(settingsPath(), "utf8")));
    language = parsed.success ? parsed.data.language : fromSystem();
  } catch {
    language = fromSystem();
  }
};

export const getLanguage = (): LanguageCode => language;

export const setLanguage = async (next: LanguageCode): Promise<void> => {
  language = next;
  await writeFile(settingsPath(), JSON.stringify({ language: next }));
};
