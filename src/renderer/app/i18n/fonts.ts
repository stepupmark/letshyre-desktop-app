import type { LanguageCode } from "@shared/i18n/languages";

// Script fonts load on demand so nobody downloads every script.
const FONT_LOADERS: Partial<Record<LanguageCode, () => Promise<unknown>>> = {
  hi: () => import("@fontsource/noto-sans-devanagari/400.css"),
  te: () => import("@fontsource/noto-sans-telugu/400.css"),
  ta: () => import("@fontsource/noto-sans-tamil/400.css"),
  ja: () => import("@fontsource/noto-sans-jp/400.css"),
  ar: () => import("@fontsource/noto-sans-arabic/400.css"),
  ur: () => import("@fontsource/noto-nastaliq-urdu/400.css"),
  bn: () => import("@fontsource/noto-sans-bengali/400.css"),
  ko: () => import("@fontsource/noto-sans-kr/400.css"),
  kn: () => import("@fontsource/noto-sans-kannada/400.css"),
  ml: () => import("@fontsource/noto-sans-malayalam/400.css"),
};

export const loadFont = async (code: LanguageCode): Promise<void> => {
  await FONT_LOADERS[code]?.();
};
