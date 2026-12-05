import { expect, test } from "vitest";
import type { MachineCheck } from "@shared/policy/scan.schema";
import { findingsOf, scanHealth } from "./detection-engine";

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

test("scanner outages and incomplete scans are reported as health states", () => {
  expect(scanHealth(silent)).toBe("unavailable");
  expect(scanHealth(failing)).toBe("partial");
  expect(findingsOf(silent)).toEqual([]);
  expect(findingsOf(failing)).toEqual([]);
});

test("a blocked app running only in the background is not reported", () => {
  const check: MachineCheck = {
    display: { status: "clear", count: 1 },
    processes: { status: "clear", found: ["msedge.exe", "zoom.exe"], background: ["msedge.exe"] },
    deep: { status: "done", result: { threats: [], notices: [], failed: [] } },
  };
  expect(findingsOf(check)).toEqual([{ code: "blocked_app", apps: ["Zoom"] }]);
});
