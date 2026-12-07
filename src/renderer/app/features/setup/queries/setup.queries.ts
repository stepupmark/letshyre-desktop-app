export const setupKeys = {
  all: ["setup"] as const,
  advance: () => [...setupKeys.all, "advance"] as const,
  leave: () => [...setupKeys.all, "leave"] as const,
  back: () => [...setupKeys.all, "back"] as const,
  language: () => [...setupKeys.all, "language"] as const,
};
