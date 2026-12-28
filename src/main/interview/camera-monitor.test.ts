import { expect, test, vi } from "vitest";
import type { VisionApi } from "@main/api/vision.api";
import { createCameraMonitor, createFrameWatchdog } from "./camera-monitor";

vi.mock("@main/journal/event-journal", () => ({ record: () => undefined }));

test("no frames for 20 s gives exactly one camera_lost, and a frame resets the wait", () => {
  let now = 0;
  const onLost = vi.fn();
  const watchdog = createFrameWatchdog(onLost, () => now);

  for (now = 0; now <= 20_000; now += 5000) watchdog.check();
  expect(onLost).toHaveBeenCalledTimes(1);

  watchdog.frame();
  for (let i = 0; i < 3; i += 1) {
    now += 5000;
    watchdog.check();
  }
  // Asleep for two minutes.
  now += 120_000;
  watchdog.check();
  expect(onLost).toHaveBeenCalledTimes(1);
});

const FRAME_MS = 5000;

test("a vision outage as long as the interview moves to on-device checks and never strikes", async () => {
  vi.useFakeTimers();
  const report = vi.fn(() => null);
  const onFallback = vi.fn();
  const detect = vi.fn<VisionApi["detect"]>(async () => null);
  const monitor = createCameraMonitor({
    api: { detect } as unknown as VisionApi,
    heldMs: 30_000,
    report,
    requestFrame: () => undefined,
    hint: () => undefined,
    apiUp: () => true,
    onFallback,
    seen: () => undefined,
    evidence: () => undefined,
  });
  for (let at = 0; at <= 15 * 60_000; at += FRAME_MS) {
    await monitor.frame(new Uint8Array());
    monitor.local(1, null);
    vi.advanceTimersByTime(FRAME_MS);
  }
  expect(onFallback.mock.calls).toEqual([[true]]);

  detect.mockResolvedValue([]);
  await monitor.frame(new Uint8Array());
  expect(onFallback).toHaveBeenLastCalledWith(false);
  expect(report).not.toHaveBeenCalled();
  vi.useRealTimers();
});
