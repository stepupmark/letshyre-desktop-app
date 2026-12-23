import { randomBytes } from "node:crypto";
import { rename, rm, writeFile } from "node:fs/promises";

const BUSY_ATTEMPTS = 3;
const BUSY_RETRY_MS = 50;

export const isBusy = (error: unknown): boolean =>
  error instanceof Error &&
  "code" in error &&
  (error.code === "EPERM" || error.code === "EBUSY" || error.code === "EACCES");

// On Windows another process, often antivirus, can hold a file open for a moment.
export const retryWhileBusy = async <T>(action: () => Promise<T>): Promise<T> => {
  for (let attempt = 1; ; attempt++) {
    try {
      return await action();
    } catch (error) {
      if (!isBusy(error) || attempt >= BUSY_ATTEMPTS) throw error;
      await new Promise((resolve) => setTimeout(resolve, BUSY_RETRY_MS));
    }
  }
};

// Readers see the old file or the new one, never a half-written one, even after a power cut.
export const writeFileAtomic = async (path: string, data: string | Uint8Array): Promise<void> => {
  const temp = `${path}.${randomBytes(6).toString("hex")}.tmp`;
  try {
    await writeFile(temp, data, { flush: true });
    await retryWhileBusy(() => rename(temp, path));
  } catch (error) {
    await rm(temp, { force: true });
    throw error;
  }
};
