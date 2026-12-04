import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

// 295 kB at 2026-12-04, plus about 10%. Raise it on purpose, not to get a build through.
const BUDGET_KB = 325;

const client = join(import.meta.dirname, "../out/renderer/client");
const html = readFileSync(join(client, "index.html"), "utf8");
const assets = new Set(
  [...html.matchAll(/(?:src|href)="(\/[^"]+\.(?:js|css))"/g)].map(([, path = ""]) => path),
);

const sizes = [...assets].map((path) => ({
  path,
  kb: gzipSync(readFileSync(join(client, path))).length / 1024,
}));
const total = sizes.reduce((sum, { kb }) => sum + kb, 0);

console.log(`renderer first load: ${total.toFixed(1)} kB gzip (budget ${BUDGET_KB} kB)`);
if (total > BUDGET_KB) {
  for (const { path, kb } of sizes.toSorted((a, b) => b.kb - a.kb).slice(0, 5)) {
    console.log(`  ${kb.toFixed(1)} kB  ${path}`);
  }
  console.error("Over budget. Lazy-load what the first screen does not need.");
  process.exit(1);
}
