import { expect, test } from "vitest";
import { practiceApi } from "./practice";

test("practice includes a voice answer and finishes without a scorecard", async () => {
  const start = await practiceApi.start(null, "practice");
  expect(start.total).toBe(3);
  expect(start.question?.kind).toBe("mcq");

  const first = await practiceApi.answer(start, { kind: "text", answer: "A. Green" }, 1);
  expect(first.next?.kind).toBe("typing");

  const second = await practiceApi.answer(start, { kind: "text", answer: "A small app." }, 2);
  expect(second.next?.kind).toBe("voice");
  expect(second.questionNumber).toBe(start.total);

  const third = await practiceApi.answer(
    start,
    { kind: "audio", audio: new Uint8Array([1]), mimeType: "audio/webm" },
    3,
  );
  expect(third).toMatchObject({ completed: true, next: null, scorecard: null });
});
