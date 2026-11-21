import { randomBytes } from "node:crypto";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { createSpillStore, open, seal, type Manifest } from "./spill-store";

test("a sealed chunk opens only at its own index and with its own key", () => {
  const key = randomBytes(32);
  const chunk = new Uint8Array([1, 2, 3, 4]);
  const sealed = seal(key, 7, chunk);

  expect([...open(key, 7, sealed)]).toEqual([1, 2, 3, 4]);
  expect(() => open(key, 8, sealed)).toThrow();
  expect(() => open(randomBytes(32), 7, sealed)).toThrow();
});

test("a scan while a recording uploads leaves it, and unreadable recent folders, in place", async () => {
  const root = await mkdtemp(join(tmpdir(), "spill-"));
  const store = createSpillStore(root, randomBytes(32));
  const active: Manifest = {
    id: "i1-1",
    interviewId: "i1",
    userId: "u1",
    uploadId: "up",
    nextIndex: 40,
    finished: true,
    createdAt: Date.now(),
  };
  await Promise.all(
    Array.from({ length: 40 }, (_, index) =>
      store.saveManifest({ ...active, sent: [...Array(index).keys()] }),
    ),
  );
  await store.put(active.id, 0, new Uint8Array([1]));
  await mkdir(join(root, "broken"));
  await writeFile(join(root, "broken", "manifest.json"), "{");

  const { found } = await store.leftovers(Date.now(), new Set([active.id]));

  expect(found).toEqual([]);
  expect(await store.waiting(active.id)).toEqual([0]);
  expect(
    JSON.parse(await readFile(join(root, active.id, "manifest.json"), "utf8")).sent,
  ).toHaveLength(39);
  expect(await readFile(join(root, "broken", "manifest.json"), "utf8")).toBe("{");
});
