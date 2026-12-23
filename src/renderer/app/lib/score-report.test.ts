import { describe, expect, it } from "vitest";
import { scorecardSchema } from "@shared/interview/interview.schema";
import { fromInterview } from "./score-report";

const interview = scorecardSchema.parse({
  overall_score: 62,
  question_breakdown: [
    { type: "MCQ", answer_provided: "B", correct_answer: "B", is_correct: true },
    { type: "PSEUDOCODE_MCQ", answer_provided: "A", correct_answer: "C", is_correct: false },
    { type: "TYPING", answer_provided: "An essay", is_correct: false },
    { type: "AUDIO", audio_file_provided: true, is_correct: true },
    { type: "VOICE", audio_file_provided: false },
    { type: "CODING", answer_provided: "  " },
    { type: "CODING", answer_provided: "return 1", is_correct: null },
  ],
});

describe("score report", () => {
  it("marks only objective answers right or wrong", () => {
    const results = fromInterview(interview).questions.map((q) => q.result);
    expect(results).toEqual([
      "correct",
      "incorrect",
      "unmarked",
      "unmarked",
      "unanswered",
      "unanswered",
      "unmarked",
    ]);
  });
});
