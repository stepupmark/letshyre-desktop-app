import type { Question } from "@shared/interview/interview.schema";

export type AnswerKind = "options" | "code" | "voice" | "text";

// Pseudocode questions are code questions with options, so options win.
export const answerKindOf = (question: Question): AnswerKind =>
  question.options.length > 0
    ? "options"
    : question.kind === "code" || question.kind === "voice"
      ? question.kind
      : "text";

export const MISSING_ANSWER = {
  options: "mcq.selectOption",
  code: "code.provideAnswer",
  voice: "voice.recordAnswer",
  text: "typing.provideAnswer",
} as const satisfies Record<AnswerKind, string>;
