import { appendFileSync, mkdirSync, renameSync, statSync } from "node:fs";
import { join } from "node:path";

type Level = "info" | "warn" | "error";

const MAX_BYTES = 5 * 1024 * 1024;
const SECRET = /(bearer\s+|"?(?:access|refresh)_?token"?\s*[:=]\s*"?)[\w.~+/=-]+/gi;

let logFile: string | null = null;

export const setLogDirectory = (dir: string): void => {
  mkdirSync(dir, { recursive: true });
  logFile = join(dir, "main.log");
};

const rotateIfLarge = (file: string): void => {
  try {
    if (statSync(file).size > MAX_BYTES) renameSync(file, `${file}.1`);
  } catch {
    // no file yet
  }
};

const describe = (detail: unknown): string => {
  if (detail === undefined) return "";
  if (detail instanceof Error) return ` ${detail.name}: ${detail.message}`;
  try {
    return ` ${JSON.stringify(detail)}`;
  } catch {
    return " [unserialisable]";
  }
};

const write = (level: Level, message: string, detail?: unknown): void => {
  const line = `${new Date().toISOString()} [${level}] ${message}${describe(detail)}`.replace(
    SECRET,
    "$1[redacted]",
  );
  console[level](line);
  if (!logFile) return;
  try {
    rotateIfLarge(logFile);
    appendFileSync(logFile, `${line}\n`);
  } catch {
    // logging must never take the app down
  }
};

export const logger = {
  info: (message: string, detail?: unknown) => write("info", message, detail),
  warn: (message: string, detail?: unknown) => write("warn", message, detail),
  error: (message: string, detail?: unknown) => write("error", message, detail),
};
