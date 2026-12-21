import { describe, expect, it } from "vitest";
import { diskState, MIN_FREE_MB, powerState } from "./readiness";

describe("powerState", () => {
  it("is fine charging or well charged, a warning when half empty, a problem when low", () => {
    expect(powerState({ charging: true, level: 0.05 })).toBe("good");
    expect(powerState({ charging: false, level: 0.6 })).toBe("good");
    expect(powerState({ charging: false, level: 0.59 })).toBe("warn");
    expect(powerState({ charging: false, level: 0.29 })).toBe("bad");
  });
});

describe("diskState", () => {
  it("needs at least the minimum free", () => {
    expect(diskState(MIN_FREE_MB)).toBe("good");
    expect(diskState(MIN_FREE_MB - 1)).toBe("bad");
  });
});
