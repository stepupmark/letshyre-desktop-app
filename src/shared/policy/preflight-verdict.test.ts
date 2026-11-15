import { expect, test } from "vitest";
import { buildVerdicts, canProceed } from "./preflight-verdict";

test("a clean machine passes; any blocked app or extra display fails", () => {
  expect(
    canProceed(buildVerdicts({ status: "clear", count: 1 }, { status: "clear", found: [] })),
  ).toBe(true);

  const withApps = buildVerdicts(
    { status: "clear", count: 1 },
    { status: "clear", found: ["zoom.exe", "anydesk.exe"] },
  );
  expect(canProceed(withApps)).toBe(false);
  expect(withApps.find((v) => v.id === "meeting")?.apps.map((a) => a.process)).toEqual([
    "zoom.exe",
  ]);
  expect(withApps.find((v) => v.id === "screen")?.status).toBe("fail");

  expect(
    canProceed(buildVerdicts({ status: "violation", count: 2 }, { status: "clear", found: [] })),
  ).toBe(false);
});

test("a probe that cannot answer blocks, it never reads as clean", () => {
  expect(
    canProceed(buildVerdicts({ status: "indeterminate" }, { status: "clear", found: [] })),
  ).toBe(false);
  expect(
    canProceed(buildVerdicts({ status: "clear", count: 1 }, { status: "indeterminate" })),
  ).toBe(false);
});
