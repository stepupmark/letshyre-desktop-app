import { randomBytes } from "node:crypto";
import { appendFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { app } from "electron";
import { logger } from "@main/platform/logger";
import { protectedFile } from "@main/platform/protected-file";
import { encodeRecord } from "./journal-codec";

export type JournalEvent = { type: string } & Record<string, unknown>;

let key: Buffer | null = null;
let filePath = "";
let seq = 0;
let writes = Promise.resolve();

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
  filePath = join(dir, `${new Date().toISOString().replaceAll(":", "-")}.journal`);
};

// Appends are serialised so records land in the order they were raised.
export const record = (event: JournalEvent): void => {
  if (!key) throw new Error("Journal written before openJournal()");
  const line = encodeRecord(key, { seq: ++seq, at: Date.now(), ...event });
  writes = writes
    .then(() => appendFile(filePath, `${line}\n`))
    .catch((error: unknown) => logger.error("journal write failed", error));
};

export const flushJournal = (): Promise<void> => writes;
