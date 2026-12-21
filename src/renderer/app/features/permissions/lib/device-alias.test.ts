import { describe, expect, it } from "vitest";
import { resolveAlias } from "./device-alias";

const mic = (deviceId: string, groupId: string) =>
  ({ deviceId, groupId, kind: "audioinput" }) as const;

describe("resolveAlias", () => {
  it("maps the default alias to the device in its group", () => {
    const devices = [mic("default", "g2"), mic("a", "g1"), mic("b", "g2")];
    expect(resolveAlias(devices, "audioinput", "default")).toBe("b");
  });

  it("keeps the alias when no real device shares its group", () => {
    expect(resolveAlias([mic("default", "g9"), mic("a", "g1")], "audioinput", "default")).toBe(
      "default",
    );
  });
});
