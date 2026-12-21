// English only for now. A language comes back with its locale files and an entry here, plus a
// font in renderer/app/i18n/fonts.ts if its script needs one.
export const LANGUAGES = [{ code: "en", dir: "ltr" }] as const;

export type LanguageCode = (typeof LANGUAGES)[number]["code"];

export const LANGUAGE_CODES = ["en"] as const satisfies readonly LanguageCode[];

export const DEFAULT_LANGUAGE: LanguageCode = "en";

export const languageDirection = (code: LanguageCode): "ltr" | "rtl" =>
  LANGUAGES.find((language) => language.code === code)?.dir ?? "ltr";
