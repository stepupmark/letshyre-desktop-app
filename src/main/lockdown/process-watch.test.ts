import { expect, test } from "vitest";
import { sameStart } from "./process-watch";

test("a FILETIME start matches Chromium's millisecond start time", () => {
  // 2025-12-12T08:00:00.000Z as FILETIME and as Unix milliseconds.
  const filetime = 134_100_000_000_000_000;
  expect(sameStart(filetime, 1_765_526_400_000)).toBe(true);
  expect(sameStart(filetime, 1_765_526_400_000 + 5000)).toBe(false);
});
