import { createHash, randomBytes } from "node:crypto";
import { appendFile, mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { app } from "electron";
import { logger } from "@main/platform/logger";
import { protectedFile } from "@main/platform/protected-file";
import { decodeRecord, encodeRecord } from "./journal-codec";

export type JournalEvent = { type: string } & Record<string, unknown>;
export type InterviewScope = { userId: string; sessionId: string; interviewId: string };

export const interviewFileKey = ({ userId, sessionId, interviewId }: InterviewScope): string =>
  createHash("sha256")
    .update(JSON.stringify([userId, sessionId, interviewId]))
    .digest("hex");

const interviewPath = (scope: InterviewScope): string =>
  join(app.getPath("userData"), "journal", `interview-${interviewFileKey(scope)}.journal`);

let key: Buffer | null = null;
let filePath = "";
let activePath: string | null = null;
let seq = 0;
let writes = Promise.resolve();
type Listener = (event: JournalEvent, scope?: InterviewScope) => void;
const listeners = new Set<Listener>();
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_AGE_MS = 30 * DAY_MS;
// Longer than a recording waits to be sent, so a late loss still finds the whole journal.
const UPLOADED_AGE_MS = 8 * DAY_MS;
const UPLOADED = ".uploaded";

const exists = (path: string): Promise<boolean> =>
  stat(path).then(
    () => true,
    () => false,
  );

const prune = async (dir: string) => {
  const names: string[] = await readdir(dir).catch(() => []);
  const now = Date.now();
  for (const name of names.filter((each) => each.endsWith(".journal"))) {
    const path = join(dir, name);
    const olderThan = (file: string, age: number) =>
      stat(file).then(
        (info) => now - info.mtimeMs > age,
        () => false,
      );
    const expired =
      (await olderThan(path, MAX_AGE_MS)) ||
      (await olderThan(`${path}${UPLOADED}`, UPLOADED_AGE_MS));
    if (!expired) continue;
    await rm(path, { force: true });
    await rm(`${path}${UPLOADED}`, { force: true });
  }
};

export const openJournal = async (): Promise<void> => {
  const dir = join(app.getPath("userData"), "journal");
  await mkdir(dir, { recursive: true });

  const keyFile = protectedFile(join(dir, "journal.key"));
  const stored = await keyFile.read(true).catch((error: unknown) => {
    logger.warn("Journal key could not be read", error);
    return undefined;
  });
  const existing = stored ? Buffer.from(stored, "base64") : null;
  key = existing?.length === 32 ? existing : randomBytes(32);
  if (existing?.length !== 32) {
    const saved =
      stored !== undefined &&
      (await keyFile.write(key.toString("base64")).catch((error: unknown) => {
        logger.warn("Journal key could not be saved", error);
        return false;
      }));
    if (!saved) logger.warn("Journal key lives in memory only");
  }
  await prune(dir).catch((error: unknown) => logger.warn("journal prune failed", error));
  filePath = join(dir, `${new Date().toISOString().replaceAll(":", "-")}.journal`);
};

export const onRecord = (listener: Listener): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const beginInterviewJournal = (scope: InterviewScope): void => {
  activePath = interviewPath(scope);
};

export const endInterviewJournal = (): void => {
  activePath = null;
};

export const readJournal = async (scope: InterviewScope): Promise<string> => {
  await writes;
  if (!key) return "";
  const current = key;
  const path = interviewPath(scope);
  const text = await readFile(path, "utf8").catch((error: unknown) => {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return "";
    throw error;
  });
  return text
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.stringify(decodeRecord(current, line)))
    .join("\n");
};

export const journalUploaded = (scope: InterviewScope): Promise<boolean> =>
  exists(`${interviewPath(scope)}${UPLOADED}`);

export const hasJournal = async (scope: InterviewScope): Promise<boolean> => {
  await writes;
  return exists(interviewPath(scope));
};

// More was written after the upload, so it goes again.
export const reopenJournal = (scope: InterviewScope): Promise<void> =>
  rm(`${interviewPath(scope)}${UPLOADED}`, { force: true });

export const markJournalUploaded = (scope: InterviewScope): Promise<void> =>
  writeFile(`${interviewPath(scope)}${UPLOADED}`, "");

// Appends are serialised so records land in the order they were raised.
// `scope` is for what happens to an interview after its journal was closed.
export const record = (event: JournalEvent, scope?: InterviewScope): void => {
  if (!key) throw new Error("Journal written before openJournal()");
  const path = scope ? interviewPath(scope) : (activePath ?? filePath);
  // A journal already deleted is not started again with only its end in it.
  const target = async () =>
    !scope || path === activePath || (await exists(path)) ? path : filePath;
  const entry = { seq: ++seq, at: Date.now(), ...event };
  const line = encodeRecord(key, entry);
  writes = writes
    .then(async () => appendFile(await target(), `${line}\n`))
    .catch((error: unknown) => logger.error("journal write failed", error));
  for (const listener of listeners) listener(entry, scope);
};

export const flushJournal = (): Promise<void> => writes;
