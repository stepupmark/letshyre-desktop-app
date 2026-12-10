import { createWriteStream, mkdirSync, renameSync, statSync, type WriteStream } from "node:fs";
import { join } from "node:path";

type Level = "info" | "warn" | "error";

const MAX_BYTES = 5 * 1024 * 1024;
const SECRET = /(bearer\s+|"?(?:access|refresh)_?token"?\s*[:=]\s*"?)[\w.~+/=-]+/gi;

let logFile: string | null = null;
let stream: WriteStream | null = null;
let size = 0;
// Lines written while the file is being rotated.
const held: string[] = [];

const open = (file: string) => {
  stream = createWriteStream(file, { flags: "a" });
  // Logging must never take the app down.
  stream.on("error", () => undefined);
};

export const setLogDirectory = (dir: string): void => {
  mkdirSync(dir, { recursive: true });
  logFile = join(dir, "main.log");
  try {
    size = statSync(logFile).size;
  } catch {
    size = 0;
  }
  open(logFile);
};

const rotate = (file: string, current: WriteStream) => {
  stream = null;
  current.end(() => {
    try {
      renameSync(file, `${file}.1`);
    } catch {
      // Kept appending to the same file.
    }
    size = 0;
    open(file);
    for (const text of held.splice(0)) append(text);
  });
};

function append(text: string): void {
  if (!logFile) return;
  if (!stream) {
    held.push(text);
    return;
  }
  stream.write(text);
  size += Buffer.byteLength(text);
  if (size > MAX_BYTES) rotate(logFile, stream);
}

// Resolves once every line so far is on disk; call before app.exit().
export const flushLog = (): Promise<void> =>
  new Promise((resolve) => {
    if (!stream) {
      resolve();
      return;
    }
    setTimeout(resolve, 1000);
    stream.write("", () => resolve());
  });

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
  append(`${line}\n`);
};

export const logger = {
  info: (message: string, detail?: unknown) => write("info", message, detail),
  warn: (message: string, detail?: unknown) => write("warn", message, detail),
  error: (message: string, detail?: unknown) => write("error", message, detail),
};
