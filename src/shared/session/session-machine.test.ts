import { expect, test } from "vitest";
import { initialSession, reduceSession, type SessionSnapshot } from "./session-machine";

const user = { id: "1", name: "Asha Rao", email: "asha@example.test", role: "Candidate" };
const at = (step: SessionSnapshot["step"]): SessionSnapshot => ({ step, user, practice: false });

test("login is accepted only from idle", () => {
  expect(reduceSession(initialSession, { type: "loggedIn", user })).toEqual(at("authenticated"));
  const locked = at("locked");
  expect(reduceSession(locked, { type: "loggedIn", user })).toBe(locked);
});

test("steps advance one at a time, never skip", () => {
  expect(reduceSession(at("authenticated"), { type: "advanced", to: "security" })).toEqual(
    at("security"),
  );
  const security = at("security");
  expect(reduceSession(security, { type: "advanced", to: "interviewing" })).toBe(security);
  expect(reduceSession(initialSession, { type: "advanced", to: "authenticated" })).toBe(
    initialSession,
  );
});

test("logout is refused once the interview is locked", () => {
  expect(reduceSession(at("rules"), { type: "loggedOut" })).toEqual(initialSession);
  for (const step of ["locked", "interviewing", "submitting"] as const) {
    const state = at(step);
    expect(reduceSession(state, { type: "loggedOut" })).toBe(state);
  }
});

test("stepping back moves one setup step, never from the security check or past the rules", () => {
  expect(reduceSession(at("permissions"), { type: "steppedBack" })).toEqual(at("security"));
  expect(reduceSession(at("rules"), { type: "steppedBack" })).toEqual(at("role"));
  const practice = { ...at("identity"), practice: true };
  expect(reduceSession(practice, { type: "steppedBack" })).toEqual({
    ...at("permissions"),
    practice: true,
  });
  for (const step of ["idle", "authenticated", "security", "locked", "interviewing"] as const) {
    const state = at(step);
    expect(reduceSession(state, { type: "steppedBack" })).toBe(state);
  }
});

test("leaving setup returns to the dashboard, but not once locked", () => {
  expect(reduceSession(at("identity"), { type: "setupLeft" })).toEqual(at("authenticated"));
  const locked = at("locked");
  expect(reduceSession(locked, { type: "setupLeft" })).toBe(locked);
});
