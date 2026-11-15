// Face verification verdicts and how mismatches count, ported from the interview site's
// useFaceMatchMonitoring. Only a match resets a run of mismatches: anything between two
// mismatches (leaving the frame, a failed call) is something a candidate could arrange.

// The candidate's own face dips to about 0.5 on a bad frame; someone else scores near 0.
export const FACE_MISMATCH_BELOW = 0.4;
// The first mismatch of a run waits this long for a second look before it counts.
export const RECHECK_MS = 1000;

export type FaceVerdict =
  | { kind: "match"; confidence: number | null }
  | { kind: "mismatch"; confidence: number | null; multipleFaces: boolean }
  | { kind: "noFace" }
  | { kind: "multipleFaces" }
  | { kind: "notRegistered" }
  | { kind: "unavailable"; reason: string }
  | { kind: "noVerdict" };

const record = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null ? { ...value } : {};

const confidenceOf = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

// Verdicts come from `violation` and `same_person` only; `success` is false on several real
// verdicts, the combined mismatch among them.
export const classifyVerification = (body: unknown): FaceVerdict => {
  const result = record(body);
  if (result["error"] === "SESSION_NOT_FOUND") return { kind: "notRegistered" };
  const error = result["error"];
  if (error) return { kind: "unavailable", reason: typeof error === "string" ? error : "error" };
  const confidence = confidenceOf(result["confidence"]);
  switch (result["violation"]) {
    case "FACE_MISMATCH":
      return { kind: "mismatch", confidence, multipleFaces: false };
    case "FACE_MISMATCH_AND_MULTIPLE_FACES":
      return { kind: "mismatch", confidence, multipleFaces: true };
    case "MULTIPLE_FACES":
      return { kind: "multipleFaces" };
    case "NO_FACE":
      return { kind: "noFace" };
    case undefined:
    case null:
      return result["same_person"] === true ? { kind: "match", confidence } : { kind: "noVerdict" };
    default:
      return { kind: "noVerdict" };
  }
};

export type FaceLimits = { inARow: number; total: number };

export type FaceRun = { streak: number; total: number; held: boolean };

export const emptyFaceRun: FaceRun = { streak: 0, total: 0, held: false };

export type FaceAction = "none" | "recheck" | "counted" | "terminate";

export const applyFaceVerdict = (
  run: FaceRun,
  verdict: FaceVerdict,
  limits: FaceLimits,
): { run: FaceRun; action: FaceAction } => {
  if (verdict.kind === "match") return { run: { ...run, streak: 0, held: false }, action: "none" };
  if (verdict.kind !== "mismatch") return { run, action: "none" };
  // In between says nothing either way.
  if (verdict.confidence !== null && verdict.confidence >= FACE_MISMATCH_BELOW) {
    return { run, action: "none" };
  }
  if (run.streak === 0 && !run.held) return { run: { ...run, held: true }, action: "recheck" };
  const next = { streak: run.streak + 1, total: run.total + 1, held: false };
  const ends = next.streak >= limits.inARow || next.total >= limits.total;
  return { run: next, action: ends ? "terminate" : "counted" };
};
