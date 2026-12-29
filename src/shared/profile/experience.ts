// The API writes experience as years.months, so 1.10 is 1 year 10 months, not 1.1 years.
export const monthsFromYears = (raw: string | number): number | null => {
  // JSON drops the trailing zero of 1.10, so numbers get their two decimals back.
  const text = typeof raw === "number" ? raw.toFixed(2) : raw.trim();
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) return null;
  const part = match[2] ?? "0";
  const months = Number(Number(part) > 11 && part.endsWith("0") ? part.slice(0, -1) : part);
  return months > 11 ? Math.round(Number(text) * 12) : Number(match[1]) * 12 + months;
};
