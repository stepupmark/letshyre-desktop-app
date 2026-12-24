import { expect, test } from "vitest";
import { checkDoor, emptyEvidence, PREFLIGHT_MAX_AGE_MS, type SetupEvidence } from "./door-check";

const now = 1_000_000;
const ready: SetupEvidence = {
  attemptsRemaining: 2,
  profileComplete: true,
  preflightPassedAt: now - 1000,
  media: { camera: "granted", microphone: "granted" },
  voiceSubmitted: true,
  faceMatched: true,
  headTurn: "done",
  roleChoice: { custom: false },
  guard: "clear",
};

test("every door opens once its evidence is in main", () => {
  for (const to of ["security", "permissions", "identity", "role", "rules"] as const) {
    expect(checkDoor(to, ready, now)).toBeNull();
  }
});

test("missing or stale evidence keeps the door shut", () => {
  expect(checkDoor("security", { ...ready, attemptsRemaining: 0 }, now)).toBe("noAttempts");
  for (const profileComplete of [false, null]) {
    expect(checkDoor("security", { ...ready, profileComplete }, now)).toBe("profileIncomplete");
    expect(checkDoor("locked", { ...ready, profileComplete }, now)).toBe("profileIncomplete");
  }
  expect(checkDoor("permissions", emptyEvidence, now)).toBe("preflightStale");
  expect(
    checkDoor("permissions", { ...ready, preflightPassedAt: now - PREFLIGHT_MAX_AGE_MS - 1 }, now),
  ).toBe("preflightStale");
  expect(
    checkDoor("identity", { ...ready, media: { camera: "granted", microphone: "denied" } }, now),
  ).toBe("mediaDenied");
  expect(checkDoor("role", { ...ready, faceMatched: false }, now)).toBe("identityIncomplete");
  expect(checkDoor("rules", { ...ready, roleChoice: null }, now)).toBe("roleMissing");
});

test("an unclear guard blocks every door after the security check", () => {
  for (const guard of ["blocked", "unverified"] as const) {
    for (const to of ["identity", "role", "rules", "locked"] as const) {
      expect(checkDoor(to, { ...ready, guard }, now)).toBe("guardBlocked");
    }
  }
});
