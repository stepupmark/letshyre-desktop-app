import { describe, expect, it } from "vitest";
import { scorecardSchema } from "@shared/interview/interview.schema";
import type { Scorecard } from "@shared/scorecard/scorecard.schema";
import { countResults, fromAccount, fromInterview } from "./score-report";

const interview = (showCorrect: boolean) =>
  scorecardSchema.parse({
    overall_score: 62,
    show_correct_answers: showCorrect,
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
    const results = fromInterview(interview(false)).questions.map((q) => q.result);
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

  it("shows correct answers only when the server allows it", () => {
    expect(fromInterview(interview(false)).questions[1]?.correctAnswer).toBeNull();
    expect(fromInterview(interview(true)).questions[1]?.correctAnswer).toBe("C");
  });

  it("counts account answers by result", () => {
    const question = {
      text: "Q",
      options: [],
      correctAnswer: null,
      feedback: null,
      hasAudio: false,
    };
    const report: Scorecard = {
      role: null,
      score: 50,
      takenAt: null,
      metrics: {},
      sections: [],
      strengths: [],
      improve: [],
      questions: [
        { ...question, kind: "mcq", answer: "A", isCorrect: true },
        { ...question, kind: "mcq", answer: "B", isCorrect: false },
        { ...question, kind: "typing", answer: "text", isCorrect: null },
        { ...question, kind: "audio", answer: "", isCorrect: null },
      ],
    };
    expect(countResults(fromAccount(report).questions)).toEqual({
      correct: 1,
      incorrect: 1,
      unmarked: 1,
      unanswered: 1,
    });
  });
});
