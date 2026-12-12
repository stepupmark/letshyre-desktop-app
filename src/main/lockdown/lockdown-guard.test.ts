import { expect, test } from "vitest";
import { classifyFocusLoss, coversDisplay, shieldSpots } from "./lockdown-guard";

const display = (id: number, x: number) => ({ id, bounds: { x, y: 0, width: 1920, height: 1080 } });

test("shields go on every other display, and the same displays give the same key", () => {
  const first = shieldSpots([display(1, 0), display(2, 1920)], 1);
  expect(first.spots.map((spot) => spot.id)).toEqual([2]);
  expect(shieldSpots([display(1, 0), display(2, 1920)], 1).key).toBe(first.key);
  expect(shieldSpots([display(1, 0), display(2, 2560)], 1).key).not.toBe(first.key);
});

test("a window covers its display past its border, and not at 80% of it", () => {
  const screen = { x: 0, y: 0, width: 1536, height: 864 };
  expect(coversDisplay(screen, screen)).toBe(true);
  // What Windows reports for a kiosk window at 125%.
  expect(coversDisplay({ x: 0, y: 0, width: 1548, height: 871 }, screen)).toBe(true);
  expect(coversDisplay({ x: 0, y: 0, width: 1229, height: 691 }, screen)).toBe(false);
  expect(coversDisplay({ ...screen, x: 1536 }, screen)).toBe(false);
});

test("our own exit dialog never counts as losing focus", () => {
  const own = "letshyre secure interview.exe";
  expect(classifyFocusLoss(own, own, false)).toBe("ours");
  expect(classifyFocusLoss("chrome.exe", own, true)).toBe("ours");
  expect(classifyFocusLoss("consent.exe", own, false)).toBe("system");
  expect(classifyFocusLoss("chrome.exe", own, false)).toBe("violation");
  expect(classifyFocusLoss(null, own, false)).toBe("violation");
});
