import { expect, test } from "vitest";
import { fakeScanMode } from "./fake-scan";

test("a packaged build ignores PROCTOR_FAKE_SCAN", () => {
  expect(fakeScanMode(true, "clean")).toBeNull();
  expect(fakeScanMode(true, "dirty")).toBeNull();
  expect(fakeScanMode(false, "dirty")).toBe("dirty");
  expect(fakeScanMode(false, "anything")).toBeNull();
});
