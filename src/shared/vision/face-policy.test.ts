import { expect, test } from "vitest";
import {
  applyFaceVerdict,
  classifyVerification,
  emptyFaceRun,
  type FaceAction,
  type FaceRun,
  type FaceVerdict,
} from "./face-policy";

const limits = { inARow: 2, total: 3 };
const mismatch: FaceVerdict = { kind: "mismatch", confidence: 0.1, multipleFaces: false };
const match: FaceVerdict = { kind: "match", confidence: 0.9 };

const play = (verdicts: FaceVerdict[]) => {
  let run: FaceRun = emptyFaceRun;
  const actions: FaceAction[] = [];
  for (const verdict of verdicts) {
    const result = applyFaceVerdict(run, verdict, limits);
    run = result.run;
    actions.push(result.action);
  }
  return actions;
};

test("a combined mismatch with other people is still a mismatch, whatever `success` says", () => {
  expect(
    classifyVerification({
      success: false,
      violation: "FACE_MISMATCH_AND_MULTIPLE_FACES",
      confidence: 0.05,
    }),
  ).toEqual({ kind: "mismatch", confidence: 0.05, multipleFaces: true });
  expect(classifyVerification({ error: "SESSION_NOT_FOUND" })).toEqual({ kind: "notRegistered" });
});

test("a lone mismatch gets a second look and a match in between clears it", () => {
  expect(play([mismatch, match, mismatch, match])).toEqual(["recheck", "none", "recheck", "none"]);
});

test("mismatches in a row end the interview; a no-face frame does not break the run", () => {
  expect(play([mismatch, mismatch, { kind: "noFace" }, mismatch])).toEqual([
    "recheck",
    "counted",
    "none",
    "terminate",
  ]);
});

test("the total limit counts across matches", () => {
  expect(play([mismatch, mismatch, match, mismatch, mismatch, match, mismatch, mismatch])).toEqual([
    "recheck",
    "counted",
    "none",
    "recheck",
    "counted",
    "none",
    "recheck",
    "terminate",
  ]);
});

test("a borderline score is neither a match nor a mismatch", () => {
  expect(play([{ kind: "mismatch", confidence: 0.5, multipleFaces: false }])).toEqual(["none"]);
});
