import { expect, test } from "vitest";
import type { MachineCheck } from "@shared/policy/scan.schema";
import { appsOf, findingsOf, scanHealth } from "./detection-engine";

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
  expect(appsOf(check).map(({ name }) => name)).toEqual(["Zoom"]);
});

test("an app that breaks two rules or runs twice is one app, and a remote session has none", () => {
  const check: MachineCheck = {
    display: { status: "clear", count: 1 },
    processes: { status: "clear", found: ["zoom.exe", "anydesk.exe"] },
    deep: {
      status: "done",
      result: {
        threats: [
          { type: "windowTitle", name: "Helper", pid: 7 },
          { type: "aiTool", name: "Cluely", pid: 7 },
          { type: "aiTool", name: "Helper", pid: 8 },
          { type: "remoteSession", name: "" },
        ],
        notices: [],
        failed: [],
      },
    },
  };
  expect(appsOf(check)).toEqual([
    {
      name: "Helper",
      code: "ai_tool",
      remote: false,
      targets: [
        { kind: "pid", pid: 7 },
        { kind: "pid", pid: 8 },
      ],
    },
    expect.objectContaining({ name: "Zoom", remote: false }),
    expect.objectContaining({ name: "AnyDesk", remote: true }),
  ]);
  expect(findingsOf(check)).toEqual([{ code: "remote_session", apps: [] }]);
});
