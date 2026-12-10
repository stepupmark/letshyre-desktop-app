import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { app } from "electron";
import { record } from "@main/journal/event-journal";

declare const NATIVE_FILE_HASHES: Record<string, string>;

let flags: string[] = [];

export const nativeIntegrityFlags = (): readonly string[] => flags;

// koffi sits outside app.asar, so asar integrity does not cover the native code the sentinel
// loads. Its hashes were taken at build time and live inside the asar.
export const checkNativeFiles = async (): Promise<void> => {
  if (!app.isPackaged) return;
  const root = join(process.resourcesPath, "app.asar.unpacked", "node_modules");
  const own = `@koromix/koffi-${process.platform}-${process.arch}/`;
  const changed: string[] = [];
  for (const [file, expected] of Object.entries(NATIVE_FILE_HASHES)) {
    if (!file.startsWith("koffi/") && !file.startsWith(own)) continue;
    const bytes = await readFile(join(root, file)).catch(() => null);
    const actual = bytes && createHash("sha256").update(bytes).digest("hex");
    if (actual !== expected) changed.push(file);
  }
  flags = changed.map((file) => `tampered:${file}`);
  record({ type: "app.integrity", checked: Object.keys(NATIVE_FILE_HASHES).length, changed });
};
