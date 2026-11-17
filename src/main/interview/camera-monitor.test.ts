import { expect, test, vi } from "vitest";
import { createFrameWatchdog } from "./camera-monitor";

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
