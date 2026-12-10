import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const sha256 = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");

// Hashes of the koffi code that ships unpacked, keyed by its path under node_modules.
export const nativeFiles = (): Record<string, string> => {
  const koffi = dirname(createRequire(import.meta.url).resolve("koffi"));
  const fromKoffi = createRequire(join(koffi, "package.json"));
  const packages: [string, string][] = [["koffi", koffi]];
  for (const arch of ["x64", "arm64"]) {
    const name = `@koromix/koffi-${process.platform}-${arch}`;
    try {
      packages.push([name, dirname(fromKoffi.resolve(`${name}/package.json`))]);
    } catch {
      // Not installed for this CPU.
    }
  }
  const files: Record<string, string> = {};
  for (const [name, dir] of packages) {
    for (const file of readdirSync(dir, { recursive: true, encoding: "utf8" })) {
      if (file.startsWith("vendor") || !/\.(c?js|node)$/.test(file)) continue;
      files[`${name}/${file.replaceAll("\\", "/")}`] = sha256(readFileSync(join(dir, file)));
    }
  }
  return files;
};
