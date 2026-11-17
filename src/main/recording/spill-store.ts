import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

// Recording chunks on disk until the backend confirms them, so memory stays flat and an
// interrupted upload resumes after a restart. Sealed with AES-256-GCM, and the chunk index
// is authenticated, so a chunk moved to another slot fails to open instead of uploading.
//
//   <root>/<recording id>/manifest.json
//   <root>/<recording id>/<index>.chunk

export type Manifest = {
  id: string;
  interviewId: string;
  // Whose recording it is; a leftover is only ever sent with that user's sign-in.
  userId: string | null;
  uploadId: string | null;
  nextIndex: number;
  // Chunks the server has taken; they stay on disk until the upload is complete.
  sent?: number[];
  finished: boolean;
  createdAt: number;
};

const IV_BYTES = 12;
const TAG_BYTES = 16;
// The backend's upload session is long gone by then.
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const indexAad = (index: number) => Buffer.from(`chunk:${index}`);

export const seal = (key: Buffer, index: number, bytes: Uint8Array): Buffer => {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv).setAAD(indexAad(index));
  const body = Buffer.concat([cipher.update(bytes), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]);
};

export const open = (key: Buffer, index: number, sealed: Buffer): Buffer => {
  const iv = sealed.subarray(0, IV_BYTES);
  const tag = sealed.subarray(IV_BYTES, IV_BYTES + TAG_BYTES);
  const decipher = createDecipheriv("aes-256-gcm", key, iv).setAAD(indexAad(index));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(sealed.subarray(IV_BYTES + TAG_BYTES)), decipher.final()]);
};

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

const isManifest = (value: unknown): value is Manifest =>
  typeof value === "object" &&
  value !== null &&
  "id" in value &&
  typeof value.id === "string" &&
  "interviewId" in value &&
  "nextIndex" in value &&
  typeof value.nextIndex === "number";

export const createSpillStore = (root: string, key: Buffer) => {
  const dirOf = (id: string) => join(root, id.replaceAll(/[^\w-]/g, "_"));
  const chunkPath = (id: string, index: number) => join(dirOf(id), `${index}.chunk`);

  return {
    saveManifest: async (manifest: Manifest): Promise<void> => {
      await mkdir(dirOf(manifest.id), { recursive: true });
      await writeFile(join(dirOf(manifest.id), "manifest.json"), JSON.stringify(manifest));
    },

    put: async (id: string, index: number, bytes: Uint8Array): Promise<void> => {
      await writeFile(chunkPath(id, index), seal(key, index, bytes));
    },

    get: async (id: string, index: number): Promise<Buffer> =>
      open(key, index, await readFile(chunkPath(id, index))),

    drop: (id: string, index: number): Promise<void> => rm(chunkPath(id, index), { force: true }),

    // Indexes still waiting, oldest first.
    waiting: async (id: string): Promise<number[]> => {
      const names = await readdir(dirOf(id)).catch(() => []);
      return names
        .filter((name) => name.endsWith(".chunk"))
        .map((name) => Number.parseInt(name, 10))
        .filter(Number.isInteger)
        .toSorted((a, b) => a - b);
    },

    remove: (id: string): Promise<void> => rm(dirOf(id), { recursive: true, force: true }),

    // Uploads left by an earlier run. Expired and unreadable ones are deleted and counted,
    // so the caller can say a recording was lost.
    leftovers: async (now: number): Promise<{ found: Manifest[]; expired: Manifest[] }> => {
      const dirs = await readdir(root).catch(() => []);
      const found: Manifest[] = [];
      const expired: Manifest[] = [];
      for (const dir of dirs) {
        const raw = await readFile(join(root, dir, "manifest.json"), "utf8").catch(() => null);
        const manifest = raw === null ? null : parseJson(raw);
        if (!isManifest(manifest) || now - manifest.createdAt > MAX_AGE_MS) {
          if (isManifest(manifest)) expired.push(manifest);
          await rm(join(root, dir), { recursive: true, force: true });
          continue;
        }
        found.push(manifest);
      }
      return { found, expired };
    },
  };
};

export type SpillStore = ReturnType<typeof createSpillStore>;
