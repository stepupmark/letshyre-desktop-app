import { describe, expect, it } from "vitest";
import type { Verdict } from "@shared/policy/scan.schema";
import { buildIssues } from "./build-issues";

const verdict = (overrides: Partial<Verdict> & Pick<Verdict, "id">): Verdict => ({
  status: "fail",
  apps: [],
  ...overrides,
});

describe("buildIssues", () => {
  it("shows an app caught by several checks once, with every reason and target", () => {
    const { apps, manual } = buildIssues([
      verdict({
        id: "ai",
        apps: [
          { process: "claude.exe", name: "Claude" },
          { process: "claude-helper.exe", name: "Claude" },
        ],
      }),
      verdict({ id: "deep", threats: [{ type: "windowTitle", name: "Claude", pid: 42 }] }),
    ]);

    expect(manual).toEqual([]);
    expect(apps).toHaveLength(1);
    expect(apps[0]?.reasons).toEqual([
      { kind: "check", check: "ai" },
      { kind: "threat", type: "windowTitle" },
    ]);
    expect(apps[0]?.targets).toEqual([
      { kind: "app", process: "claude.exe" },
      { kind: "app", process: "claude-helper.exe" },
      { kind: "pid", pid: 42 },
    ]);
  });

  it("keeps what can't be closed as a manual fix, and never drops a failing check", () => {
    const { apps, manual } = buildIssues([
      verdict({ id: "hdmi", displayCount: 2 }),
      verdict({ id: "deep", threats: [{ type: "virtualMachine", name: "VirtualBox" }] }),
      verdict({ id: "browser" }),
    ]);

    expect(apps).toEqual([]);
    expect(manual.map((issue) => issue.key)).toEqual([
      "display",
      "threat:virtualMachine:VirtualBox",
      "check:browser",
    ]);
  });
});
