import { expect, test } from "vitest";
import type { DeepResult } from "@shared/sentinel/threat.schema";
import { buildVerdicts, canProceed } from "./preflight-verdict";
import type { MachineCheck } from "./scan.schema";

const deep = (result: Partial<DeepResult> = {}): MachineCheck["deep"] => ({
  status: "done",
  result: { threats: [], notices: [], failed: [], ...result },
});

const machine = (overrides: Partial<MachineCheck> = {}): MachineCheck => ({
  display: { status: "clear", count: 1 },
  processes: { status: "clear", found: [] },
  deep: deep(),
  ...overrides,
});

test("a clean machine passes; any blocked app, extra display or threat fails", () => {
  expect(canProceed(buildVerdicts(machine()))).toBe(true);

  const withApps = buildVerdicts(
    machine({ processes: { status: "clear", found: ["zoom.exe", "anydesk.exe"] } }),
  );
  expect(canProceed(withApps)).toBe(false);
  expect(withApps.find((v) => v.id === "meeting")?.apps.map((a) => a.process)).toEqual([
    "zoom.exe",
  ]);
  expect(withApps.find((v) => v.id === "screen")?.status).toBe("fail");

  expect(canProceed(buildVerdicts(machine({ display: { status: "violation", count: 2 } })))).toBe(
    false,
  );

  const threat = buildVerdicts(
    machine({
      deep: deep({ threats: [{ type: "remoteSession", name: "" }], failed: ["windows"] }),
    }),
  );
  expect(threat.find((v) => v.id === "deep")?.status).toBe("fail");
});

test("a probe that cannot answer blocks, it never reads as clean", () => {
  for (const broken of [
    machine({ display: { status: "indeterminate" } }),
    machine({ processes: { status: "indeterminate" } }),
    machine({ deep: { status: "indeterminate" } }),
    machine({ deep: deep({ failed: ["virtualCamera"] }) }),
  ]) {
    expect(canProceed(buildVerdicts(broken))).toBe(false);
  }
});

test("an idle virtual camera is a notice, not a block", () => {
  const verdicts = buildVerdicts(machine({ deep: deep({ notices: ["OBS Virtual Camera"] }) }));
  expect(canProceed(verdicts)).toBe(true);
  expect(verdicts.find((v) => v.id === "deep")?.notices).toEqual(["OBS Virtual Camera"]);
});
