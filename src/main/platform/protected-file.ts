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
    read: async (): Promise<string | null> => {
      if (!(await safeStorage.isAsyncEncryptionAvailable())) return null;
      try {
        const { result, shouldReEncrypt } = await safeStorage.decryptStringAsync(
          await readFile(path),
        );
        if (shouldReEncrypt) await write(result);
        return result;
      } catch {
        return null;
      }
    },
    write,
    remove: () => rm(path, { force: true }),
  };
};
