import { expect, test, vi } from "vitest";
import { createMachineScan } from "../machine-scan";
import { createDarwinPlatform } from "./darwin";

vi.mock("koffi", () => ({
  load: () => {
    throw new Error("no library");
  },
}));

test("macOS checks whose native calls fail are unverified, not clear", () => {
  const platform = { ...createDarwinPlatform(), processes: () => [], remoteSession: () => false };
  const { deep, monitors } = createMachineScan(platform, new Set())();

  expect(deep.failed).toEqual(expect.arrayContaining(["windows", "displays"]));
  expect(deep.flags).toContain("checkFailed:displays:no library");
  expect(monitors).toBeNull();
});
