import { randomBytes } from "node:crypto";
import { appendFile, mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { app } from "electron";
import { logger } from "@main/platform/logger";
import { protectedFile } from "@main/platform/protected-file";
import { decodeRecord, encodeRecord } from "./journal-codec";

export type JournalEvent = { type: string } & Record<string, unknown>;

let key: Buffer | null = null;
let filePath = "";
let seq = 0;
let writes = Promise.resolve();
const listeners = new Set<(event: JournalEvent) => void>();
// Uploaded runs are deleted at the next launch; any run is kept at most this long.
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const UPLOADED = ".uploaded";

const prune = async (dir: string) => {
  const names: string[] = await readdir(dir).catch(() => []);
  const now = Date.now();
  for (const name of names.filter((each) => each.endsWith(".journal"))) {
    const path = join(dir, name);
    const uploaded = names.includes(`${name}${UPLOADED}`);
    const old = await stat(path)
      .then((info) => now - info.mtimeMs > MAX_AGE_MS)
      .catch(() => false);
    if (!uploaded && !old) continue;
    await rm(path, { force: true });
    await rm(`${path}${UPLOADED}`, { force: true });
  }
};

export const openJournal = async (): Promise<void> => {
  const dir = join(app.getPath("userData"), "journal");
  await mkdir(dir, { recursive: true });

  const keyFile = protectedFile(join(dir, "journal.key"));
  const stored = await keyFile.read();
  if (stored) {
    key = Buffer.from(stored, "base64");
  } else {
    key = randomBytes(32);
    if (!(await keyFile.write(key.toString("base64")))) {
      logger.warn("OS keystore unavailable; journal key lives in memory only");
    }
  }
  await prune(dir).catch((error: unknown) => logger.warn("journal prune failed", error));
  filePath = join(dir, `${new Date().toISOString().replaceAll(":", "-")}.journal`);
};

export const onRecord = (listener: (event: JournalEvent) => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

// This run's journal as plain JSON lines, for the upload after submit.
export const readJournal = async (): Promise<string> => {
  await writes;
  if (!key || !filePath) return "";
  const current = key;
  const text = await readFile(filePath, "utf8").catch(() => "");
  return text
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      try {
        return JSON.stringify(decodeRecord(current, line));
      } catch {
        return null;
      }
    })
    .filter((line): line is string => line !== null)
    .join("\n");
};

export const markJournalUploaded = (): Promise<void> =>
  filePath ? writeFile(`${filePath}${UPLOADED}`, "") : Promise.resolve();

// Appends are serialised so records land in the order they were raised.
export const record = (event: JournalEvent): void => {
  if (!key) throw new Error("Journal written before openJournal()");
  const line = encodeRecord(key, { seq: ++seq, at: Date.now(), ...event });
  writes = writes
    .then(() => appendFile(filePath, `${line}\n`))
    .catch((error: unknown) => logger.error("journal write failed", error));
  for (const listener of listeners) listener(event);
};

export const flushJournal = (): Promise<void> => writes;
