// macOS reports "zoom.us" where the blocklist may say "zoom.us.app", so suffixes are ignored.
const stripBundle = (name: string): string => name.toLowerCase().replace(/\.(app|exe)$/, "");

export const matchRunning = (running: readonly string[], blocked: readonly string[]): string[] => {
  const names = new Set(running.map(stripBundle));
  return blocked.filter((name) => names.has(stripBundle(name)));
};
