import { expect, test } from "vitest";
import { createCauseWatch, createPauseBudget, PAUSE_LIMIT_MS } from "./outage";

test("outages share one pause, sleep counts, and our own trouble does not use it", () => {
  let now = 0;
  const budget = createPauseBudget(() => now);
  budget.start("network");
  now += 60_000;
  budget.stop();
  now += 500_000;
  budget.start("server");
  now += 120_000;
  budget.start("network");
  budget.spend(200_000);
  expect(budget.leftMs("network")).toBe(PAUSE_LIMIT_MS.network - 260_000);
  expect(budget.leftMs("server")).toBe(PAUSE_LIMIT_MS.server - 120_000);
  now += 100_000;
  expect(budget.leftMs("network")).toBe(0);
});

test("our server is blamed only once the internet has been up for a while without it", () => {
  let now = 0;
  const cause = createCauseWatch(() => now);
  expect(cause("internet")).toBe("network");
  now += 14_000;
  expect(cause("internet")).toBe("network");
  now += 1000;
  expect(cause("internet")).toBe("server");
  expect(cause("none")).toBe("network");
  expect(cause("internet")).toBe("network");
  expect(cause("login")).toBe("network");
});
