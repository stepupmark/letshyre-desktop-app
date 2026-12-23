import type { Scorecard as InterviewScorecard } from "@shared/interview/interview.schema";
import {
  METRIC_KEYS,
  type Scorecard as AccountScorecard,
} from "@shared/scorecard/scorecard.schema";

type Kind = AccountScorecard["questions"][number]["kind"];
type MetricKey = (typeof METRIC_KEYS)[number];

export type AnswerResult = "correct" | "incorrect" | "unmarked" | "unanswered";

export type ReportQuestion = {
  number: number;
  kind: Kind;
  text: string;
  codeSnippet: string | null;
  options: string[];
  answer: string;
  correctAnswer: string | null;
  feedback: string | null;
  hasAudio: boolean;
  result: AnswerResult;
};

export type ScoreReport = {
  score: number | null;
  metrics: Partial<Record<MetricKey, number | null>>;
  sections: AccountScorecard["sections"];
  strengths: string[];
  improve: string[];
  recommendations: string[];
  questions: ReportQuestion[];
};

const KINDS: Record<string, Kind> = {
  MCQ: "mcq",
  MCQ_PSEUDOCODE: "mcq",
  PSEUDOCODE_MCQ: "mcq",
  CODE: "coding",
  CODING: "coding",
  TYPING: "typing",
  TEXT: "typing",
  AUDIO: "audio",
  VOICE: "audio",
};

// Spoken and written answers are scored as a whole, never marked right or wrong.
const resultOf = (
  q: Pick<ReportQuestion, "kind" | "answer" | "hasAudio">,
  isCorrect: boolean | null,
): AnswerResult => {
  const answered = q.kind === "audio" ? q.hasAudio : q.answer.trim() !== "";
  if (!answered) return "unanswered";
  if (isCorrect === null || q.kind === "typing" || q.kind === "audio") return "unmarked";
  return isCorrect ? "correct" : "incorrect";
};

export const fromInterview = (scorecard: InterviewScorecard): ScoreReport => {
  const showCorrect = scorecard.show_correct_answers === true;
  return {
    score: scorecard.overall_score,
    metrics: Object.fromEntries(METRIC_KEYS.map((key) => [key, scorecard.comm_metrics[key]])),
    sections: [],
    strengths: scorecard.strengths,
    improve: scorecard.areas_for_improvement,
    recommendations: scorecard.recommendations,
    questions: scorecard.question_breakdown.map((raw, index) => {
      const question = {
        number: raw.question_number ?? index + 1,
        kind: KINDS[raw.type.toUpperCase()] ?? "other",
        text: raw.question_text,
        codeSnippet: raw.code_snippet || null,
        options: [],
        answer: raw.answer_provided,
        correctAnswer: showCorrect ? raw.correct_answer || null : null,
        feedback: null,
        hasAudio: raw.audio_file_provided,
      };
      return { ...question, result: resultOf(question, raw.is_correct) };
    }),
  };
};

export const fromAccount = (report: AccountScorecard): ScoreReport => ({
  score: report.score,
  metrics: report.metrics,
  sections: report.sections,
  strengths: report.strengths,
  improve: report.improve,
  recommendations: [],
  questions: report.questions.map((raw, index) => {
    const question = {
      number: index + 1,
      kind: raw.kind,
      text: raw.text,
      codeSnippet: null,
      options: raw.options,
      answer: raw.answer,
      correctAnswer: raw.correctAnswer,
      feedback: raw.feedback,
      hasAudio: raw.hasAudio,
    };
    return { ...question, result: resultOf(question, raw.isCorrect) };
  }),
});

export const countResults = (
  questions: readonly ReportQuestion[],
): Record<AnswerResult, number> => {
  const counts = { correct: 0, incorrect: 0, unmarked: 0, unanswered: 0 };
  for (const question of questions) counts[question.result] += 1;
  return counts;
};
