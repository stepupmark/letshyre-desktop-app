import { expect, test } from "vitest";
import { toScorecard } from "./scorecard.api";

const mcq = {
  type: "MCQ",
  question_text: "Q",
  options: ["a", "b"],
  answer_provided: "a",
  correct_answer: "b",
  is_correct: false,
};

test("correct answers stay hidden unless the server allows them", () => {
  const body = { data: { category_scores: { question_breakdown: [mcq] } } };
  expect(toScorecard(body).questions[0]?.correctAnswer).toBeNull();
  const allowed = {
    data: { show_correct_answers: true, category_scores: { question_breakdown: [mcq] } },
  };
  expect(toScorecard(allowed).questions[0]?.correctAnswer).toBe("b");
});

test("an interview that ended early stops at the first unanswered question", () => {
  const body = {
    data: {
      category_scores: {
        question_breakdown: [
          mcq,
          { type: "TYPING", answer_provided: "" },
          { type: "TYPING", answer_provided: "late" },
        ],
      },
    },
  };
  expect(toScorecard(body).questions).toHaveLength(1);
});
