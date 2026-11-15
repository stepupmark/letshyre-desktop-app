type Level = "info" | "warn" | "error";

const write = (level: Level, message: string, detail?: unknown): void => {
  const line = `${new Date().toISOString()} [${level}] ${message}`;
  if (detail === undefined) console[level](line);
  else console[level](line, detail);
};

export const logger = {
  info: (message: string, detail?: unknown) => write("info", message, detail),
  warn: (message: string, detail?: unknown) => write("warn", message, detail),
  error: (message: string, detail?: unknown) => write("error", message, detail),
};
