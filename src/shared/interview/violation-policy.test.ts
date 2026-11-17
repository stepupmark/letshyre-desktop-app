import { expect, test } from "vitest";
import {
  admitViolation,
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

test("a blocked app ends the interview at once; a display is a strike", () => {
  expect(play([["blocked_app", 0]])).toEqual(["terminate"]);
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
