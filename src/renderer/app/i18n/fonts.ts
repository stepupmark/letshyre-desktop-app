import type { LanguageCode } from "@shared/i18n/languages";

// Script fonts load on demand so nobody downloads every script. English needs none; a
// language that does is added here with it, e.g. hi: () => import("@fontsource/noto-sans-devanagari/400.css").
const FONT_LOADERS: Partial<Record<LanguageCode, () => Promise<unknown>>> = {};

export const loadFont = async (code: LanguageCode): Promise<void> => {
  await FONT_LOADERS[code]?.();
};
