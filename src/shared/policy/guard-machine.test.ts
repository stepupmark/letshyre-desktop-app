import { expect, test } from "vitest";
import {
  GUARD_UNVERIFIED_TICKS,
  initialGuard,
  nextGuard,
  type GuardIssue,
  type GuardTick,
} from "./guard-machine";

const issue: GuardIssue = { check: "browser", apps: [{ process: "chrome.exe", name: "Chrome" }] };
const clean: GuardTick = { dirty: [], unanswered: [] };
const dirty: GuardTick = { dirty: [issue], unanswered: [] };
const silent: GuardTick = { dirty: [], unanswered: [{ check: "hdmi", apps: [] }] };

test("a violation blocks at once and lifts only after two clean ticks", () => {
  const blocked = nextGuard(initialGuard, dirty);
  expect(blocked.status).toBe("blocked");
  const once = nextGuard(blocked, clean);
  expect(once.status).toBe("blocked");
  expect(nextGuard(once, clean).status).toBe("clear");
});

test("a silent probe blocks after repeated misses, or at once on a door check", () => {
  let state = initialGuard;
  for (let tick = 1; tick < GUARD_UNVERIFIED_TICKS; tick += 1) {
    state = nextGuard(state, silent);
    expect(state.status).toBe("clear");
  }
  expect(nextGuard(state, silent).status).toBe("unverified");
  expect(nextGuard(initialGuard, silent, true).status).toBe("unverified");
});
