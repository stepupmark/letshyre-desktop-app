// Pure parsing of the OS process listing, kept apart so it tests without spawning anything.

const stripBundle = (name: string): string => name.toLowerCase().replace(/\.(app|exe)$/, "");

// `tasklist /FO CSV /NH`: one quoted image name per line, compared case-insensitively.
export const matchWindowsImages = (stdout: string, blocked: readonly string[]): string[] => {
  const running = new Set<string>();
  for (const line of stdout.split(/\r?\n/)) {
    const image = /^"([^"]+)"/.exec(line.trim())?.[1];
    if (image) running.add(image.toLowerCase());
  }
  return blocked.filter((name) => running.has(name.toLowerCase()));
};

// `ps -Aco comm=`: one command per line; .app and .exe suffixes are ignored.
export const matchMacCommands = (stdout: string, blocked: readonly string[]): string[] => {
  const running = new Set(
    stdout
      .split("\n")
      .map((line) => stripBundle(line.trim().split("/").pop() ?? ""))
      .filter(Boolean),
  );
  return blocked.filter((name) => running.has(stripBundle(name)));
};
