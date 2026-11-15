import { expect, test } from "vitest";
import { FRAME_MS, hasSpeech, summarizeSpeech } from "./speech";

const frames = (pattern: string) => pattern.split("").map((mark) => (mark === "S" ? 0.9 : 0.1));

test("clicks and coughs are not speech, so a take of them counts as empty", () => {
  const summary = summarizeSpeech(frames("..SS....S..SS..."));
  expect(summary).toEqual({ speechMs: 0, startMs: null, endMs: null });
  expect(hasSpeech(summary)).toBe(false);
});

test("speech runs are summed and bounded, and enough of them is a real answer", () => {
  const take = `..${"S".repeat(10)}...${"S".repeat(8)}.`;
  const summary = summarizeSpeech(frames(take));
  expect(summary).toEqual({ speechMs: 18 * FRAME_MS, startMs: 2 * FRAME_MS, endMs: 23 * FRAME_MS });
  expect(hasSpeech(summary)).toBe(true);
});
