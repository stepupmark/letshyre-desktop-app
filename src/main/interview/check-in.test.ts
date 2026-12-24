import { expect, test } from "vitest";
import { createMissCounter, deadlineCorrectionMs, SAME_DROP_MS } from "./check-in";

const counted = (counts: boolean) => [
  null,
  { type: "disconnected", counts },
  null,
  { type: "reconnected", offlineMs: 15_000 },
];

test("two missed heartbeats count one disconnect, and drops close together are the same one", () => {
  let now = 0;
  const counter = createMissCounter(() => now);
  const drop = () =>
    [false, false, false, true].map((reached) => {
      now += 5000;
      return counter.observe(reached);
    });

  expect(drop()).toEqual(counted(true));
  now += 60_000;
  expect(drop()).toEqual(counted(false));
  now += SAME_DROP_MS;
  expect(drop()).toEqual(counted(true));
});

test("an earlier server deadline wins; a later one never adds time", () => {
  expect(deadlineCorrectionMs(300_000, 240_000)).toBe(60_000);
  expect(deadlineCorrectionMs(300_000, 360_000)).toBe(0);
  expect(deadlineCorrectionMs(300_000, 299_500)).toBe(0);
});
