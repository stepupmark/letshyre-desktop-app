import { mkdir, readFile, rename, rm } from "node:fs/promises";
import { basename, dirname } from "node:path";
import { safeStorage } from "electron";
import { retryWhileBusy, writeFileAtomic } from "./atomic-write";
import { logger } from "./logger";

const KEYSTORE_ATTEMPTS = 5;
const KEYSTORE_RETRY_MS = 200;

// Electron has no error code for this; the message is all that tells it from damaged bytes.
const isKeystoreBusy = (error: unknown): boolean =>
  error instanceof Error && error.message.includes("temporarily unavailable");

// Null when the keystore works but the bytes no longer open.
const decrypt = async (bytes: Buffer) => {
  if (!(await safeStorage.isAsyncEncryptionAvailable())) throw new Error("Keystore unavailable");
  for (let attempt = 1; ; attempt++) {
    try {
      return await safeStorage.decryptStringAsync(bytes);
    } catch (error) {
      if (!isKeystoreBusy(error)) return null;
      if (attempt >= KEYSTORE_ATTEMPTS) throw error;
      await new Promise((resolve) => setTimeout(resolve, KEYSTORE_RETRY_MS));
    }
  }
};

// A small file encrypted with the OS keystore (DPAPI / Keychain).
export const protectedFile = (path: string) => {
  const write = async (text: string): Promise<boolean> => {
    if (!(await safeStorage.isAsyncEncryptionAvailable())) return false;
    await mkdir(dirname(path), { recursive: true });
    await writeFileAtomic(path, await safeStorage.encryptStringAsync(text));
    return true;
  };

  // Kept for support, out of the way of the next save.
  const setAside = async (): Promise<void> => {
    logger.warn(`${basename(path)} is damaged and was set aside`);
    await rename(path, `${path}.corrupt`);
  };

  return {
    // `strict` throws when the file cannot be read for now, rather than reporting it as absent.
    read: async (strict = false): Promise<string | null> => {
      try {
        const opened = await decrypt(await readFile(path));
        if (!opened) {
          await setAside();
          return null;
        }
        const { result, shouldReEncrypt } = opened;
        if (shouldReEncrypt) await write(result);
        return result;
      } catch (error) {
        if (strict && !(error instanceof Error && "code" in error && error.code === "ENOENT"))
          throw error;
        return null;
      }
    },
    write,
    setAside,
    remove: () => rm(path, { force: true }),
    // Takes a copy that was set aside too, for secrets that must not outlive their use.
    purge: async (): Promise<void> => {
      await Promise.all(
        [path, `${path}.corrupt`].map((each) => retryWhileBusy(() => rm(each, { force: true }))),
      );
    },
  };
};
