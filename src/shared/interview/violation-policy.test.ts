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

test.each(["blocked_app", "ai_tool", "remote_session", "overlay"] as const)(
  "%s costs strikes and never ends the interview by itself",
  (code) => {
    expect(
      play([
        [code, 0],
        [code, 3000],
        [code, VIOLATION_COOLDOWN_MS],
      ]),
    ).toEqual(["strike", "cooldown", "strike"]);
  },
);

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

// The decisions when a terminate rule is seen at once and again at `second`.
const sightings = (second: number) => {
  const first = admitViolation(emptyLedger, "ai_tool", 0, "terminate");
  return [first.decision, admitViolation(first.ledger, "ai_tool", second, "terminate").decision];
};

test("a rule the server sets to terminate needs a second sighting soon after the first", () => {
  expect(sightings(3000)).toEqual(["confirm", "terminate"]);
  expect(sightings(CONFIRM_WINDOW_MS + 5000)).toEqual(["confirm", "confirm"]);
});

test("a rule in flag mode never strikes", () => {
  expect(admitViolation(emptyLedger, "blocked_app", 0, "flag").decision).toBe("flag");
});
