import { currentLocale } from "@/i18n/i18n";

export const dateOf = (raw: string | null): string | null => {
  const time = Date.parse(raw ?? "");
  return Number.isNaN(time)
    ? null
    : new Intl.DateTimeFormat(currentLocale(), { dateStyle: "medium" }).format(time);
};

export const shortDateOf = (raw: string | null): string | null => {
  const time = Date.parse(raw ?? "");
  return Number.isNaN(time)
    ? null
    : new Intl.DateTimeFormat(currentLocale(), { day: "numeric", month: "short" }).format(time);
};

// Lakhs to at most two decimals, as the pay form on the website accepts them.
export const lakhsOf = (n: number): string => String(Math.round(n * 100) / 100);

const unit = (name: "month" | "year", n: number) =>
  new Intl.NumberFormat(currentLocale(), {
    style: "unit",
    unit: name,
    unitDisplay: "long",
    maximumFractionDigits: 1,
  }).format(n);

const YEARS = /^(\d+(?:\.\d+)?)\s*(?:years?|yrs?)$/i;

// Resume parsing sends tenure as decimal years ("0.11 years"); anything else is the
// candidate's own words.
export const durationOf = (raw: string | null): string | null => {
  const text = raw?.trim();
  if (!text) return null;
  const match = YEARS.exec(text);
  if (!match) return text;
  const years = Number(match[1]);
  return years < 1
    ? unit("month", Math.max(1, Math.round(years * 12)))
    : unit("year", Math.round(years * 10) / 10);
};

export const initialsOf = (name: string): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
