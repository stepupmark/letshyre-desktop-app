import { randomBytes } from "node:crypto";
import { rename, rm, writeFile } from "node:fs/promises";

const RENAME_ATTEMPTS = 3;
const RENAME_RETRY_MS = 50;

const isBusy = (error: unknown): boolean =>
  error instanceof Error && "code" in error && (error.code === "EPERM" || error.code === "EBUSY");

// Readers see the old file or the new one, never a half-written one. On Windows a rename can
// briefly fail while another process (often antivirus) has the file open.
export const writeFileAtomic = async (path: string, data: string | Uint8Array): Promise<void> => {
  const temp = `${path}.${randomBytes(6).toString("hex")}.tmp`;
  try {
    await writeFile(temp, data);
    for (let attempt = 1; ; attempt++) {
      try {
        await rename(temp, path);
        return;
      } catch (error) {
        if (!isBusy(error) || attempt >= RENAME_ATTEMPTS) throw error;
        await new Promise((resolve) => setTimeout(resolve, RENAME_RETRY_MS));
      }
    }
  } catch (error) {
    await rm(temp, { force: true });
    throw error;
  }
};
