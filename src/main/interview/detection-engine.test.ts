import { expect, test } from "vitest";
import type { MachineCheck } from "@shared/policy/scan.schema";
import { findingsOf, unverifiedTracker } from "./detection-engine";

const silent: MachineCheck = {
  display: { status: "clear", count: 1 },
  processes: { status: "indeterminate" },
  deep: { status: "indeterminate" },
};

const failing: MachineCheck = {
  display: { status: "clear", count: 1 },
  processes: { status: "clear", found: [] },
  deep: { status: "done", result: { threats: [], notices: [], failed: ["windows"] } },
};

test("a sentinel that stays down for 30 s raises nothing", () => {
  const unverified = unverifiedTracker();
  expect(Array.from({ length: 6 }, () => unverified(silent))).not.toContain(true);
});

test("checks that keep failing while the sentinel answers are unverified", () => {
  const unverified = unverifiedTracker();
  expect([failing, silent, failing, failing].map(unverified)).toEqual([false, false, false, true]);
});

test("a blocked app running only in the background is not reported", () => {
  const check: MachineCheck = {
    display: { status: "clear", count: 1 },
    processes: { status: "clear", found: ["msedge.exe", "zoom.exe"], background: ["msedge.exe"] },
    deep: { status: "done", result: { threats: [], notices: [], failed: [] } },
  };
  expect(findingsOf(check)).toEqual([{ code: "blocked_app", apps: ["Zoom"] }]);
});
