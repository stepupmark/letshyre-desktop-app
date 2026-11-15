export const LANGUAGES = [
  { code: "en", dir: "ltr" },
  { code: "hi", dir: "ltr" },
  { code: "te", dir: "ltr" },
  { code: "ta", dir: "ltr" },
  { code: "ja", dir: "ltr" },
  { code: "ru", dir: "ltr" },
  { code: "ar", dir: "rtl" },
  { code: "fr", dir: "ltr" },
  { code: "es", dir: "ltr" },
  { code: "pt", dir: "ltr" },
  { code: "ur", dir: "rtl" },
  { code: "bn", dir: "ltr" },
  { code: "de", dir: "ltr" },
  { code: "it", dir: "ltr" },
  { code: "nl", dir: "ltr" },
  { code: "ko", dir: "ltr" },
  { code: "id", dir: "ltr" },
  { code: "kn", dir: "ltr" },
  { code: "ml", dir: "ltr" },
] as const;

export type LanguageCode = (typeof LANGUAGES)[number]["code"];

export const LANGUAGE_CODES = [
  "en",
  "hi",
  "te",
  "ta",
  "ja",
  "ru",
  "ar",
  "fr",
  "es",
  "pt",
  "ur",
  "bn",
  "de",
  "it",
  "nl",
  "ko",
  "id",
  "kn",
  "ml",
] as const satisfies readonly LanguageCode[];

export const DEFAULT_LANGUAGE: LanguageCode = "en";

export const languageDirection = (code: LanguageCode): "ltr" | "rtl" =>
  LANGUAGES.find((language) => language.code === code)?.dir ?? "ltr";
