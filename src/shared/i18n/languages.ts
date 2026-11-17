// English only until the other translations are complete; their files stay in the repo and
// come back by adding them here (with a font in renderer/app/i18n/fonts.ts if the script needs one).
export const LANGUAGES = [{ code: "en", dir: "ltr" }] as const;

export type LanguageCode = (typeof LANGUAGES)[number]["code"];

export const LANGUAGE_CODES = ["en"] as const satisfies readonly LanguageCode[];

export const DEFAULT_LANGUAGE: LanguageCode = "en";

export const languageDirection = (code: LanguageCode): "ltr" | "rtl" =>
  LANGUAGES.find((language) => language.code === code)?.dir ?? "ltr";
