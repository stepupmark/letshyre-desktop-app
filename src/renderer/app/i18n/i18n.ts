import i18next from "i18next";
import ICU from "i18next-icu";
import { initReactI18next } from "react-i18next";
import {
  DEFAULT_LANGUAGE,
  LANGUAGE_CODES,
  languageDirection,
  type LanguageCode,
} from "@shared/i18n/languages";
import { loadFont } from "./fonts";

export const NAMESPACES = ["common", "errors", "interview", "questions", "desktop"] as const;

// Only English goes into the build for now (see LANGUAGES); widen this with it.
const bundles = import.meta.glob<{ default: Record<string, unknown> }>("./locales/en/*.json");

const loadBundle = async (code: LanguageCode) => {
  const entries = await Promise.all(
    NAMESPACES.map(async (ns) => {
      const load = bundles[`./locales/${code}/${ns}.json`];
      return [ns, load ? (await load()).default : {}] as const;
    }),
  );
  return Object.fromEntries(entries);
};

const applyDocument = (code: LanguageCode): void => {
  document.documentElement.lang = code;
  document.documentElement.dir = languageDirection(code);
};

let ready: Promise<void> | null = null;

// For Intl formatting, so dates and lists follow the language the app is shown in.
export const currentLocale = (): string => i18next.resolvedLanguage ?? i18next.language ?? "en";

export const initI18n = (code: LanguageCode): Promise<void> =>
  (ready ??= (async () => {
    const languages = [...new Set([code, DEFAULT_LANGUAGE])];
    const loaded = await Promise.all(
      languages.map(async (lang) => [lang, await loadBundle(lang)] as const),
    );
    await loadFont(code);
    await i18next
      .use(ICU)
      .use(initReactI18next)
      .init({
        resources: Object.fromEntries(loaded),
        lng: code,
        fallbackLng: DEFAULT_LANGUAGE,
        supportedLngs: LANGUAGE_CODES,
        ns: NAMESPACES,
        defaultNS: "desktop",
        returnEmptyString: false,
        interpolation: { escapeValue: false },
      });
    applyDocument(code);
  })());

export const changeLanguage = async (code: LanguageCode): Promise<void> => {
  if (!i18next.hasResourceBundle(code, "desktop")) {
    const bundle = await loadBundle(code);
    for (const [ns, resources] of Object.entries(bundle)) {
      i18next.addResourceBundle(code, ns, resources);
    }
  }
  await loadFont(code);
  await i18next.changeLanguage(code);
  applyDocument(code);
};
