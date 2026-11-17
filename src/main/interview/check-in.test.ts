import { expect, test } from "vitest";
import { createMissCounter, deadlineCorrectionMs } from "./check-in";

test("two missed heartbeats count one disconnect", () => {
  const counter = createMissCounter();
  expect([false, false, false, true].map(counter.observe)).toEqual([
    null,
    "disconnected",
    null,
    "reconnected",
  ]);
});

test("an earlier server deadline wins; a later one never adds time", () => {
  expect(deadlineCorrectionMs(300_000, 240_000)).toBe(60_000);
  expect(deadlineCorrectionMs(300_000, 360_000)).toBe(0);
  expect(deadlineCorrectionMs(300_000, 299_500)).toBe(0);
});
