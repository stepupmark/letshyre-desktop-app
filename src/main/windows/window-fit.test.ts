import { describe, expect, it } from "vitest";
import { fitSetupWindow } from "./window-fit";

describe("fitSetupWindow", () => {
  it("opens at the preferred size when it fits", () => {
    expect(fitSetupWindow({ width: 1920, height: 1040 })).toEqual({
      width: 1200,
      height: 800,
      minWidth: 960,
      minHeight: 640,
      maximize: false,
    });
  });

  it("stays inside a work area smaller than the minimum and opens maximised", () => {
    expect(fitSetupWindow({ width: 1093, height: 582 })).toEqual({
      width: 1093,
      height: 582,
      minWidth: 960,
      minHeight: 582,
      maximize: true,
    });
  });
});
