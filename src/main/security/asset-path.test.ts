import { join, resolve } from "node:path";
import { expect, test } from "vitest";
import { resolveAssetPath } from "./asset-path";

const root = resolve("out/renderer/client");

test("resolves files inside the root", () => {
  expect(resolveAssetPath(root, "/assets/app.js")).toBe(join(root, "assets", "app.js"));
});

test("rejects paths that escape the root", () => {
  expect(resolveAssetPath(root, "/../../package.json")).toBeNull();
  expect(resolveAssetPath(root, "/..%2f..%2fpackage.json")).toBeNull();
  expect(resolveAssetPath(root, "/assets/..%5c..%5c..%5cpackage.json")).toBeNull();
  expect(resolveAssetPath(root, "/%00.js")).toBeNull();
  expect(resolveAssetPath(root, "/%E0%A4%A")).toBeNull();
});
