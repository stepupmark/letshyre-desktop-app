import { expect, test } from "vitest";
import { devAllowList, fakeScanMode } from "./fake-scan";

test("a packaged build ignores PROCTOR_FAKE_SCAN", () => {
  expect(fakeScanMode(true, "clean")).toBeNull();
  expect(fakeScanMode(true, "dirty")).toBeNull();
  expect(fakeScanMode(false, "dirty")).toBe("dirty");
  expect(fakeScanMode(false, "anything")).toBeNull();
});

test("a packaged build ignores PROCTOR_DEV_ALLOW, and only image names are kept", () => {
  expect(devAllowList(true, "chrome.exe")).toEqual([]);
  expect(devAllowList(false, " Chrome.exe,claude.exe,,claude.exe, ../x, Claude.app")).toEqual([
    "chrome.exe",
    "claude.exe",
    "claude.app",
  ]);
  expect(devAllowList(false, undefined)).toEqual([]);
});
