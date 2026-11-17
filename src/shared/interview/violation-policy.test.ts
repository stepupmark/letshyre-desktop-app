import { expect, test } from "vitest";
import {
  admitViolation,
  CONFIRM_WINDOW_MS,
  emptyLedger,
  REACTION_WINDOW_MS,
  VIOLATION_COOLDOWN_MS,
  type ViolationCode,
  type ViolationLedger,
} from "./violation-policy";

const play = (steps: [ViolationCode, number][]) => {
  let ledger: ViolationLedger = emptyLedger;
  return steps.map(([code, at]) => {
    const result = admitViolation(ledger, code, at);
    ledger = result.ledger;
    return result.decision;
  });
};

test("a blocked app ends the interview on a second sighting; a display is a strike", () => {
  expect(
    play([
      ["blocked_app", 0],
      ["blocked_app", 3000],
    ]),
  ).toEqual(["confirm", "terminate"]);
  expect(play([["external_display", 0]])).toEqual(["strike"]);
});

test("a lost camera and a sleeping computer are strikes, not endings", () => {
  expect(
    play([
      ["camera_lost", 0],
      ["camera_lost", VIOLATION_COOLDOWN_MS],
    ]),
  ).toEqual(["strike", "strike"]);
  expect(play([["system_suspend", 0]])).toEqual(["strike"]);
});

test("an overlay warns first and ends the interview the second time", () => {
  expect(
    play([
      ["overlay", 0],
      ["overlay", VIOLATION_COOLDOWN_MS],
    ]),
  ).toEqual(["strike", "terminate"]);
});

test("one ongoing problem is not counted again inside the cooldown", () => {
  expect(
    play([
      ["focus_lost", 0],
      ["focus_lost", 5000],
    ]),
  ).toEqual(["strike", "cooldown"]);
});

test("a strike held by the reaction window is not counted toward termination", () => {
  const decisions = play([
    ["focus_lost", 0],
    ["overlay", 2000],
    ["overlay", REACTION_WINDOW_MS + 1],
  ]);
  expect(decisions).toEqual(["strike", "cooldown", "strike"]);
});

test("a persisting problem strikes again at 30 s, not 15 s", () => {
  expect(
    play([
      ["external_display", 0],
      ["external_display", 15_000],
      ["external_display", 30_000],
    ]),
  ).toEqual(["strike", "cooldown", "strike"]);
});

test("a HIGH finding seen once and gone on the recheck does not end the interview", () => {
  expect(
    play([
      ["ai_tool", 0],
      ["ai_tool", CONFIRM_WINDOW_MS + 5000],
    ]),
  ).toEqual(["confirm", "confirm"]);
});

test("a rule in flag mode never strikes, and a mode overrides the built-in severity", () => {
  expect(admitViolation(emptyLedger, "blocked_app", 0, "flag").decision).toBe("flag");
  expect(admitViolation(emptyLedger, "ai_tool", 0, "strike").decision).toBe("strike");
});
