import { randomUUID } from "node:crypto";
import type { Question } from "@shared/interview/interview.schema";
import type { InterviewApi } from "@main/api/interview.api";

export const PRACTICE_DURATION_MS = 5 * 60_000;

const QUESTIONS: Question[] = [
  {
    kind: "mcq",
    type: "MCQ",
    text: "Practice question: which of these is a primary colour of light?",
    options: ["A. Green", "B. Orange", "C. Purple", "D. Brown"],
    codeSnippet: null,
  },
  {
    kind: "typing",
    type: "TEXT",
    text: "Practice question: in a sentence or two, describe a project you are proud of.",
    options: [],
    codeSnippet: null,
  },
  {
    kind: "voice",
    type: "VOICE",
    text: "Record a short answer about something you learned recently. Play it back to check that your voice is clear, then finish the rehearsal.",
    options: [],
    codeSnippet: null,
  },
];

// Served on this computer: nothing reaches the server, so no attempt is used and nothing is
// scored.
export const practiceApi: InterviewApi = {
  start: async () => {
    const id = `practice-${randomUUID()}`;
    return {
      interviewId: id,
      sessionId: id,
      question: QUESTIONS[0] ?? null,
      questionNumber: 1,
      total: QUESTIONS.length,
      remainingMs: null,
      visionToken: null,
    };
  },

  answer: async (_ids, _input, questionNumber) => {
    const next = QUESTIONS[questionNumber] ?? null;
    return next
      ? { next, questionNumber: questionNumber + 1, completed: false, scorecard: null }
      : { next: null, questionNumber: null, completed: true, scorecard: null };
  },

  autoSubmit: async () => ({ scorecard: null, terminated: false }),
};
