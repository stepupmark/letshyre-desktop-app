import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { protectedFile } from "./protected-file";

const keystore = vi.hoisted(() => ({ available: true, busyReads: 0 }));
vi.mock("electron", () => ({
  safeStorage: {
    isAsyncEncryptionAvailable: async () => keystore.available,
    encryptStringAsync: async (text: string) => Buffer.from(`sealed:${text}`),
    decryptStringAsync: async (bytes: Buffer) => {
      if (keystore.busyReads-- > 0)
        throw new Error("safeStorage.decryptStringAsync is temporarily unavailable.");
      const text = bytes.toString();
      if (!text.startsWith("sealed:")) throw new Error("Error while decrypting");
      return { result: text.slice(7), shouldReEncrypt: false };
    },
  },
}));
vi.mock("./logger", () => ({ logger: { warn: () => undefined } }));

let dir = "";
beforeEach(async () => {
  keystore.available = true;
  keystore.busyReads = 0;
  dir = await mkdtemp(join(tmpdir(), "protected-"));
  await writeFile(join(dir, "key.enc"), "damaged");
});
afterEach(() => rm(dir, { recursive: true, force: true }));

test("a damaged file is set aside and the next save works", async () => {
  const file = protectedFile(join(dir, "key.enc"));
  expect(await file.read(true)).toBeNull();
  expect(await readdir(dir)).toEqual(["key.enc.corrupt"]);
  await file.write("fresh");
  expect(await file.read(true)).toBe("fresh");
});

test("a file is left alone while the keystore is unavailable", async () => {
  keystore.available = false;
  await expect(protectedFile(join(dir, "key.enc")).read(true)).rejects.toThrow();
  expect(await readFile(join(dir, "key.enc"), "utf8")).toBe("damaged");
});

test("a busy keystore is asked again and never costs the file", async () => {
  const file = protectedFile(join(dir, "key.enc"));
  await file.write("kept");
  keystore.busyReads = 1;
  expect(await file.read(true)).toBe("kept");
  keystore.busyReads = Number.POSITIVE_INFINITY;
  await expect(file.read(true)).rejects.toThrow("temporarily unavailable");
  keystore.busyReads = 0;
  expect(await file.read(true)).toBe("kept");
});
