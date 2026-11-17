import { expect, test } from "vitest";
import { shieldSpots } from "./lockdown-guard";

const display = (id: number, x: number) => ({ id, bounds: { x, y: 0, width: 1920, height: 1080 } });

test("shields go on every other display, and the same displays give the same key", () => {
  const first = shieldSpots([display(1, 0), display(2, 1920)], 1);
  expect(first.spots.map((spot) => spot.id)).toEqual([2]);
  expect(shieldSpots([display(1, 0), display(2, 1920)], 1).key).toBe(first.key);
  expect(shieldSpots([display(1, 0), display(2, 2560)], 1).key).not.toBe(first.key);
});
