import { monthsFromYears } from "@shared/profile/experience";
import { currentLocale } from "@/i18n/i18n";

export const dateOf = (raw: string | null): string | null => {
  const time = Date.parse(raw ?? "");
  return Number.isNaN(time)
    ? null
    : new Intl.DateTimeFormat(currentLocale(), { dateStyle: "medium" }).format(time);
};

const UNITS = [
  ["year", 365],
  ["month", 30],
  ["week", 7],
  ["day", 1],
] as const;

export const sinceOf = (raw: string | null): string => {
  const days = Math.round((Date.parse(raw ?? "") - Date.now()) / 86_400_000);
  const [unit, size] = UNITS.find(([, length]) => Math.abs(days) >= length) ?? ["day", 1];
  return new Intl.RelativeTimeFormat(currentLocale(), { numeric: "auto" }).format(
    Math.round(days / size),
    unit,
  );
};

// Lakhs to at most two decimals, as the pay form on the website accepts them.
export const lakhsOf = (n: number): string => String(Math.round(n * 100) / 100);

const amount = (name: "month" | "year", n: number) =>
  new Intl.NumberFormat(currentLocale(), { style: "unit", unit: name, unitDisplay: "long" }).format(
    n,
  );

export const monthsText = (total: number): string => {
  const years = Math.floor(total / 12);
  const months = total % 12;
  const parts = [years > 0 && amount("year", years), months > 0 && amount("month", months)];
  return new Intl.ListFormat(currentLocale(), { type: "unit" }).format(
    parts.filter((part) => part !== false),
  );
};

// Resume parsing sends "0.11 years"; anything else is the candidate's own words.
export const durationOf = (raw: string | null): string | null => {
  const years = /^([\d.]+)\s*(?:years?|yrs?)$/i.exec(raw?.trim() ?? "")?.[1];
  const months = years ? monthsFromYears(years) : null;
  return months ? monthsText(months) : raw;
};

export const initialsOf = (name: string): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
