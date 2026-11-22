import { expect, test } from "vitest";
import { milestoneFor } from "./time-milestones";

test("each announcement fires at its mark and holds until the next", () => {
  expect(milestoneFor(300_001)).toBeNull();
  expect(milestoneFor(300_000)).toBe(300_000);
  expect(milestoneFor(121_000)).toBe(300_000);
  expect(milestoneFor(60_000)).toBe(60_000);
  expect(milestoneFor(29_000)).toBe(30_000);
  expect(milestoneFor(0)).toBe(30_000);
});
