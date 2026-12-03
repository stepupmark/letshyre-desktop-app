// Lists translation keys that English has and another language lacks, per namespace.
// Run: pnpm check:locales. Pass --strict to fail when any are missing (for when languages ship).
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const LOCALES = join(import.meta.dirname, "../src/renderer/app/i18n/locales");
const strict = process.argv.includes("--strict");

type Tree = { [key: string]: string | Tree };

const keysOf = (tree: Tree, prefix = ""): string[] =>
  Object.entries(tree).flatMap(([key, value]) =>
    typeof value === "string" ? [prefix + key] : keysOf(value, `${prefix}${key}.`),
  );

const read = async (language: string, file: string): Promise<Tree> => {
  try {
    const tree: Tree = JSON.parse(await readFile(join(LOCALES, language, file), "utf8"));
    return tree;
  } catch {
    return {};
  }
};

const files = (await readdir(join(LOCALES, "en"))).filter((file) => file.endsWith(".json"));
const languages = (await readdir(LOCALES)).filter((language) => language !== "en");
let missingTotal = 0;

for (const language of languages) {
  const missing: string[] = [];
  for (const file of files) {
    const theirs = new Set(keysOf(await read(language, file)));
    for (const key of keysOf(await read("en", file))) {
      if (!theirs.has(key)) missing.push(`${file.replace(".json", "")}:${key}`);
    }
  }
  missingTotal += missing.length;
  console.log(`${language}: ${missing.length === 0 ? "complete" : `${missing.length} missing`}`);
}

if (strict && missingTotal > 0) process.exit(1);
