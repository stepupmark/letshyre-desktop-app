// Readers for the API's loosely typed replies: a bad field becomes null, never a failed page.

export const str = (value: unknown): string | null =>
  typeof value === "string" && value.trim() !== "" ? value.trim() : null;

// Number("") is 0 and Number(undefined) is NaN, so a missing number must be explicit.
export const num = (value: unknown): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

export const record = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? { ...value } : {};

// Older profiles store their lists as JSON strings.
export const list = (value: unknown): unknown[] => {
  if (typeof value === "string") {
    try {
      const parsed: unknown = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return Array.isArray(value) ? value : [];
};

export const strings = (value: unknown): string[] =>
  list(value)
    .map(str)
    .filter((item): item is string => item !== null);

const nameOf = (item: unknown): string | null =>
  typeof item === "string" ? str(item) : (str(record(item)["name"]) ?? str(record(item)["title"]));

// Plain strings or { name } objects, without repeats.
export const names = (value: unknown): string[] => [
  ...new Set(
    list(value)
      .map(nameOf)
      .filter((name): name is string => name !== null),
  ),
];

// The API wraps most replies in { success, data }.
export const payload = (body: unknown): unknown => {
  const wrapped = record(body);
  return "data" in wrapped ? wrapped["data"] : body;
};
