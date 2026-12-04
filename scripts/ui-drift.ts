// Fails when a file in components/ui no longer matches the shadcn registry. Those files are
// CLI-owned: change them with `shadcn add --overwrite`, never by hand.
import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const components = readdirSync(join(root, "src/renderer/app/components/ui"))
  .filter((name) => name.endsWith(".tsx"))
  .map((name) => name.slice(0, -".tsx".length));

// Every component in one call: the registry resolves a component differently on its own.
const output = execFileSync(
  process.execPath,
  [join(root, "node_modules/shadcn/dist/index.js"), "add", ...components, "--dry-run"],
  { cwd: root, encoding: "utf8" },
);

const drifted = [...output.matchAll(/^\W+(\S+\.tsx)\s+(?!skip)(\w+)/gm)].map(
  ([, path = "", action = ""]) => `${path} (${action})`,
);

if (drifted.length > 0) {
  console.error(
    `ui-drift: ${drifted.length} file(s) differ from the registry:\n  ${drifted.join("\n  ")}`,
  );
  process.exit(1);
}
console.log(`ui-drift: ${components.length} component(s) match the registry`);
