import { expect, test } from "vitest";
import {
  initialInterview,
  reduceInterview,
  type InterviewEvent,
  type InterviewState,
} from "./interview-machine";

const limits = { strikes: 3, disconnects: 3 };

const run = (events: InterviewEvent[], from: InterviewState = initialInterview) =>
  events.reduce((state, event) => reduceInterview(state, event, limits), from);

const live = run([
  { type: "startRequested" },
  { type: "started", question: null, questionNumber: 1, total: 4 },
]);

const strike: InterviewEvent = { type: "strike", code: "focus_lost", apps: [] };

test("the strike limit auto-submits once, and later triggers cannot change the reason", () => {
  const twice = run([strike, strike], live);
  expect(twice.phase).toBe("active");

  const third = run([strike], twice);
  expect(third).toMatchObject({ phase: "autoSubmitting", reason: "violation_limit", strikes: 3 });
  expect(run([{ type: "timeUp" }, { type: "disconnected" }, strike], third)).toBe(third);

  const ended = run([{ type: "autoSubmitted", scorecard: null, serverTerminated: false }], third);
  expect(ended).toMatchObject({ phase: "ended", endReason: "terminated" });
});

test("running out of time or network is not a termination", () => {
  const expired = run(
    [{ type: "timeUp" }, { type: "autoSubmitted", scorecard: null, serverTerminated: false }],
    live,
  );
  expect(expired.endReason).toBe("expired");

  const dropped = run(
    [
      { type: "disconnected" },
      { type: "disconnected" },
      { type: "disconnected" },
      { type: "autoSubmitted", scorecard: null, serverTerminated: false },
    ],
    live,
  );
  expect(dropped).toMatchObject({ reason: "network_disconnects", endReason: "auto-submitted" });
});

test("a failed auto-submit keeps the reason and can be retried", () => {
  const failed = run(
    [{ type: "terminate", reason: "electron_security" }, { type: "autoSubmitFailed" }],
    live,
  );
  expect(failed.phase).toBe("autoSubmitFailed");
  expect(run([strike], failed)).toBe(failed);
  expect(run([{ type: "autoSubmitRetried" }], failed)).toMatchObject({
    phase: "autoSubmitting",
    reason: "electron_security",
  });
});

test("violations while an answer is being sent still count", () => {
  const sending = run([{ type: "answerSent" }], live);
  expect(run([{ type: "terminate", reason: "electron_security" }], sending).phase).toBe(
    "autoSubmitting",
  );
});
