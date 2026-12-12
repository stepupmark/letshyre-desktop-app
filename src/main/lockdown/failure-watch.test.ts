import { expect, test, vi } from "vitest";
import { noteLockFailure, watchLockFailures } from "./failure-watch";

test("three failures within a minute while locked offer the exit once", () => {
  const offer = vi.fn();
  noteLockFailure(0);
  const stop = watchLockFailures(offer);
  noteLockFailure(0);
  noteLockFailure(30_000);
  noteLockFailure(61_000);
  expect(offer).not.toHaveBeenCalled();
  noteLockFailure(62_000);
  expect(offer).toHaveBeenCalledTimes(1);
  for (const at of [63_000, 64_000, 65_000]) noteLockFailure(at);
  expect(offer).toHaveBeenCalledTimes(1);
  stop();
});
