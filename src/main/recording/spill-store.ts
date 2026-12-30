import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { mkdir, readdir, readFile, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import type { InterviewScope } from "@main/journal/event-journal";
import { writeFileAtomic } from "@main/platform/atomic-write";

// Recording chunks on disk until the backend confirms them, so memory stays flat and an
// interrupted upload resumes after a restart. Sealed with AES-256-GCM, and the chunk index
// is authenticated, so a chunk moved to another slot fails to open instead of uploading.
//
//   <root>/<recording id>/manifest.json
//   <root>/<recording id>/<index>.chunk

export type Manifest = {
  id: string;
  interviewId: string;
  // Missing in recordings made by an older version.
  sessionId?: string;
  // Whose recording it is; a leftover is only ever sent with that user's sign-in.
  userId: string | null;
  uploadId: string | null;
  nextIndex: number;
  // Chunks the server has taken; they stay on disk until it has joined them.
  sent?: number[];
  finished: boolean;
  // The server may already have it all, so its status is asked first.
  completeSent?: boolean;
  incomplete?: boolean;
  // Nothing left to send; only the files still have to go.
  discarded?: boolean;
  createdAt: number;
};

export const scopeOf = ({
  userId,
  sessionId,
  interviewId,
}: Manifest): InterviewScope | undefined =>
  userId && sessionId ? { userId, sessionId, interviewId } : undefined;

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

const dirName = (id: string) => id.replaceAll(/[^\w-]/g, "_");

export const createSpillStore = (root: string, key: Buffer) => {
  const dirOf = (id: string) => join(root, dirName(id));
  const chunkPath = (id: string, index: number) => join(dirOf(id), `${index}.chunk`);
  // Uploads save the manifest in parallel; each recording's saves run one after another.
  const saving = new Map<string, Promise<void>>();

  return {
    saveManifest: (manifest: Manifest): Promise<void> => {
      const write = async () => {
        await mkdir(dirOf(manifest.id), { recursive: true });
        await writeFileAtomic(join(dirOf(manifest.id), "manifest.json"), JSON.stringify(manifest));
      };
      const next = (saving.get(manifest.id) ?? Promise.resolve()).then(write);
      const settled = next.catch(() => undefined);
      saving.set(manifest.id, settled);
      void settled.then(() => {
        if (saving.get(manifest.id) === settled) saving.delete(manifest.id);
        return undefined;
      });
      return next;
    },

    put: async (id: string, index: number, bytes: Uint8Array): Promise<void> => {
      await writeFileAtomic(chunkPath(id, index), seal(key, index, bytes));
    },

    get: async (id: string, index: number): Promise<Buffer> =>
      open(key, index, await readFile(chunkPath(id, index))),

    drop: (id: string, index: number): Promise<void> => rm(chunkPath(id, index), { force: true }),

    waiting: async (id: string): Promise<number[]> => {
      const names = await readdir(dirOf(id)).catch(() => []);
      return names
        .filter((name) => name.endsWith(".chunk"))
        .map((name) => Number.parseInt(name, 10))
        .filter(Number.isInteger)
        .toSorted((a, b) => a - b);
    },

    // A save still running would write the folder back.
    remove: async (id: string): Promise<void> => {
      await saving.get(id);
      await rm(dirOf(id), { recursive: true, force: true });
    },

    // Uploads left by an earlier run, skipping the ones this run is still sending. Expired
    // ones are deleted and returned so the caller can log the loss. A folder whose manifest
    // cannot be read is left alone until it is too old to upload anyway.
    leftovers: async (
      now: number,
      active: ReadonlySet<string> = new Set(),
    ): Promise<{ found: Manifest[]; expired: Manifest[] }> => {
      const skip = new Set([...active].map(dirName));
      const dirs = await readdir(root).catch(() => []);
      const found: Manifest[] = [];
      const expired: Manifest[] = [];
      for (const dir of dirs) {
        if (skip.has(dir)) continue;
        const path = join(root, dir);
        const raw = await readFile(join(path, "manifest.json"), "utf8").catch(() => null);
        const manifest = raw === null ? null : parseJson(raw);
        if (isManifest(manifest)) {
          if (!manifest.discarded) {
            if (now - manifest.createdAt <= MAX_AGE_MS) {
              found.push(manifest);
              continue;
            }
            expired.push(manifest);
          }
        } else {
          const info = await stat(path).catch(() => null);
          if (!info?.isDirectory() || now - info.mtimeMs <= MAX_AGE_MS) continue;
        }
        // One folder held open must not keep the other recordings from being sent.
        await rm(path, { recursive: true, force: true }).catch(() => undefined);
      }
      return { found, expired };
    },
  };
};

export type SpillStore = ReturnType<typeof createSpillStore>;
