import { mkdir, readFile, rm } from "node:fs/promises";
import { dirname } from "node:path";
import { safeStorage } from "electron";
import { writeFileAtomic } from "./atomic-write";

// A small file encrypted with the OS keystore (DPAPI / Keychain).
export const protectedFile = (path: string) => {
  const write = async (text: string): Promise<boolean> => {
    if (!(await safeStorage.isAsyncEncryptionAvailable())) return false;
    await mkdir(dirname(path), { recursive: true });
    await writeFileAtomic(path, await safeStorage.encryptStringAsync(text));
    return true;
  };

  return {
    read: async (strict = false): Promise<string | null> => {
      try {
        const bytes = await readFile(path);
        if (!(await safeStorage.isAsyncEncryptionAvailable()))
          throw new Error("Keystore unavailable");
        const { result, shouldReEncrypt } = await safeStorage.decryptStringAsync(bytes);
        if (shouldReEncrypt) await write(result);
        return result;
      } catch (error) {
        if (strict && !(error instanceof Error && "code" in error && error.code === "ENOENT"))
          throw error;
        return null;
      }
    },
    write,
    remove: () => rm(path, { force: true }),
  };
};
