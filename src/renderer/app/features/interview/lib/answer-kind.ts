import type { Question } from "@shared/interview/interview.schema";

export type AnswerKind = "options" | "code" | "voice" | "text";

// Pseudocode questions are code questions with options, so options win.
export const answerKindOf = (question: Question): AnswerKind =>
  question.options.length > 0
    ? "options"
    : question.kind === "code" || question.kind === "voice"
      ? question.kind
      : "text";

export const questionTypeOf = (question: Question) =>
  question.kind === "code" && question.options.length > 0 ? "pseudocode" : question.kind;

export const QUESTION_TYPE = {
  mcq: "mcq.badge",
  typing: "typing.badge",
  code: "code.badgeCoding",
  pseudocode: "code.badgePseudocode",
  voice: "voice.badge",
} as const satisfies Record<ReturnType<typeof questionTypeOf>, string>;

export const MISSING_ANSWER = {
  options: "mcq.selectOption",
  code: "code.provideAnswer",
  voice: "voice.recordAnswer",
  text: "typing.provideAnswer",
} as const satisfies Record<AnswerKind, string>;
