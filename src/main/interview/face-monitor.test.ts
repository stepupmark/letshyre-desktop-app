import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { VisionApi } from "@main/api/vision.api";
import { createFaceMonitor } from "./face-monitor";

const record = vi.hoisted(() => vi.fn());
vi.mock("@main/journal/event-journal", () => ({ record }));
vi.mock("@main/platform/logger", () => ({ logger: { warn: () => undefined } }));

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

test("a service that keeps forgetting the face is asked again, and a reviewer is told once", async () => {
  const registerFace = vi.fn(async () => undefined);
  const verify = vi.fn(async () => ({ kind: "notRegistered" }));
  const monitor = createFaceMonitor({
    api: { registerFace, verify } as unknown as VisionApi,
    sessionId: "s1",
    reference: new Uint8Array([1]),
    limits: { inARow: 3, total: 5 },
    onMismatchLimit: () => undefined,
    onCounted: () => undefined,
    requestFrame: () => undefined,
  });
  await vi.advanceTimersByTimeAsync(0);
  for (let i = 0; i < 4; i += 1) {
    await monitor.frame(new Uint8Array([2]));
    await vi.advanceTimersByTimeAsync(30_000);
  }
  expect(registerFace).toHaveBeenCalledTimes(5);
  const told = record.mock.calls.filter(([{ type }]) => type === "face.checksInterrupted");
  expect(told).toHaveLength(1);
  monitor.stop();
});
