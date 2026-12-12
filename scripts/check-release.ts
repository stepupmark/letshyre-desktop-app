import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { FuseV1Options, getCurrentFuseWire } from "@electron/fuses";
import { FuseState } from "@electron/fuses/dist/constants.js";
import manifest from "../package.json" with { type: "json" };

const output = "dist";
const mac = process.platform === "darwin";
const files = await readdir(output, { withFileTypes: true });
const dirs = files.filter(
  (entry) =>
    entry.isDirectory() && (mac ? /^mac(?:-|$)/.test(entry.name) : /^win(?:-|$)/.test(entry.name)),
);
if (!dirs.length) throw new Error("No packaged desktop app found");

const required = [
  [FuseV1Options.RunAsNode, false],
  [FuseV1Options.EnableNodeOptionsEnvironmentVariable, false],
  [FuseV1Options.EnableNodeCliInspectArguments, false],
  [FuseV1Options.EnableEmbeddedAsarIntegrityValidation, true],
  [FuseV1Options.OnlyLoadAppFromAsar, true],
] as const;

for (const { name } of dirs) {
  const folder = join(output, name);
  const app = join(folder, `${manifest.productName}.${mac ? "app" : "exe"}`);
  const fuses = await getCurrentFuseWire(app);
  for (const [fuse, enabled] of required) {
    if (fuses[fuse] !== (enabled ? FuseState.ENABLE : FuseState.DISABLE))
      throw new Error(`${name}: incorrect value for ${FuseV1Options[fuse]}`);
  }
  const resources = mac ? join(app, "Contents", "Resources") : join(folder, "resources");
  const feed = await readFile(join(resources, "app-update.yml"), "utf8");
  if (!feed.includes("repo: letshre-electron-app") || !feed.includes("owner: ShivajiVS"))
    throw new Error(`${name}: update feed differs from the desktop release feed`);
  // Without it the Windows updater installs whatever the feed serves, signed or not.
  if (!mac && !/^publisherName:/m.test(feed))
    throw new Error(`${name}: app-update.yml names no publisher`);
}
const metadata = files.filter((file) => /^(latest|beta|alpha)(?:-.*)?\.yml$/.test(file.name));
if (!metadata.length) throw new Error("No updater metadata was built");
const artifacts = new Set(files.filter((file) => file.isFile()).map((file) => file.name));
for (const { name } of metadata) {
  const text = await readFile(join(output, name), "utf8");
  const urls = [...text.matchAll(/^\s+- url: (\S+)$/gm)];
  if (!urls.length || urls.some(([, url]) => !url || !artifacts.has(url)))
    throw new Error(`${name}: update metadata references an artifact without a matching filename`);
}
