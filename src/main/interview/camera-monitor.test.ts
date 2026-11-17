import { expect, test, vi } from "vitest";
import { createFrameWatchdog, createVisionOutage } from "./camera-monitor";

test("no frames for 20 s gives exactly one camera_lost, and a frame resets the wait", () => {
  let now = 0;
  const onLost = vi.fn();
  const watchdog = createFrameWatchdog(onLost, () => now);

  for (now = 0; now <= 20_000; now += 5000) watchdog.check();
  expect(onLost).toHaveBeenCalledTimes(1);

  watchdog.frame();
  now += 19_000;
  watchdog.check();
  expect(onLost).toHaveBeenCalledTimes(1);
});

const blocksIn = (apiUp: boolean) => {
  const outage = createVisionOutage();
  const seen = [];
  for (let now = 0; now <= 120_000; now += 5000) seen.push(outage(false, apiUp, now));
  return seen.filter((step) => step === "blocked").length;
};

test("vision silent for 120 s while the API answers gives one block; with the API down, none", () => {
  expect(blocksIn(true)).toBe(1);
  expect(blocksIn(false)).toBe(0);
});
