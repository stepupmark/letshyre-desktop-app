import { mkdir, readFile, rename, rm } from "node:fs/promises";
import { basename, dirname } from "node:path";
import { safeStorage } from "electron";
import { writeFileAtomic } from "./atomic-write";
import { logger } from "./logger";

// Null when the keystore works but the bytes no longer open.
const decrypt = async (bytes: Buffer) => {
  if (!(await safeStorage.isAsyncEncryptionAvailable())) throw new Error("Keystore unavailable");
  return safeStorage.decryptStringAsync(bytes).catch(() => null);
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
  };
};
