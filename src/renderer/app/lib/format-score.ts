import { currentLocale } from "@/i18n/i18n";

export const formatScore = (score: number): string =>
  new Intl.NumberFormat(currentLocale(), { maximumFractionDigits: 2 }).format(score);
