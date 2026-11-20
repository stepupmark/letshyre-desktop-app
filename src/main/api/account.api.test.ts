import { expect, test } from "vitest";
import { resetErrorOf, toScorecard } from "./account.api";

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

test("an unknown email is recognised, so the page can hide it", () => {
  const error = {
    isAxiosError: true,
    response: { status: 404, data: { message: "No account found with this email address." } },
  };
  expect(resetErrorOf(error, "sendFailed")).toBe("noAccount");
});

test("a refusal it can't read is the step's own failure, not a wrong code", () => {
  const error = {
    isAxiosError: true,
    response: { status: 400, data: { message: "This password is too common." } },
  };
  expect(resetErrorOf(error, "saveFailed")).toBe("saveFailed");
});
