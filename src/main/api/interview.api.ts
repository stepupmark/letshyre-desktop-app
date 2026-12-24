import type { AxiosInstance } from "axios";
import { z } from "zod";
import {
  apiQuestionSchema,
  scorecardSchema,
  type AnswerInput,
  type Question,
  type Scorecard,
} from "@shared/interview/interview.schema";
import type { RoleChoice } from "@shared/setup/setup.schema";

const BASE = "/user/v1/candidate/interview/ai";
// Generating the questions is slow, so the start request gets longer than usual.
const START_TIMEOUT_MS = 60_000;
// The server grades an answer before replying. A voice answer also needs time to upload,
// assumed here at no less than 64 KB/s.
const ANSWER_TIMEOUT_MS = 45_000;
const UPLOAD_BYTES_PER_MS = 64;

export const expectedUploadMs = (input: AnswerInput): number =>
  input.kind === "audio" ? Math.round(input.audio.byteLength / UPLOAD_BYTES_PER_MS) : 0;

// The server has no field for a skipped question, so the answer itself says why it is missing.
const SKIPPED_ANSWER = "[No answer: the candidate's microphone did not work]";

const answerBody = (input: AnswerInput) => {
  if (input.kind === "text") return { answer: input.answer };
  if (input.kind === "skip") return { answer: SKIPPED_ANSWER };
  const audio = Buffer.from(input.audio).toString("base64");
  return { audio_file: `data:${input.mimeType};base64,${audio}` };
};

const id = z.union([z.string(), z.number()]).transform(String);

const count = z
  .unknown()
  .optional()
  .transform((value) => (typeof value === "number" && value > 0 ? value : null));

const optionalQuestion = z
  .unknown()
  .optional()
  .transform((value) => {
    const parsed = apiQuestionSchema.safeParse(value);
    return parsed.success && parsed.data.text ? parsed.data : null;
  });

const optionalScorecard = z
  .unknown()
  .optional()
  .transform((value) => {
    const parsed = scorecardSchema.safeParse(value);
    if (!parsed.success) return null;
    const { data } = parsed;
    if (data.show_correct_answers === true) return data;
    return {
      ...data,
      question_breakdown: data.question_breakdown.map((question) => ({
        ...question,
        correct_answer: "",
      })),
    };
  });

const aiSchema = z
  .looseObject({
    question: optionalQuestion,
    next_question: optionalQuestion,
    current_index: count,
    total_questions: count,
    completed: z.unknown().optional(),
    is_completed: z.unknown().optional(),
    terminated: z.unknown().optional(),
    scorecard: optionalScorecard,
  })
  .catch({
    question: null,
    next_question: null,
    current_index: null,
    total_questions: null,
    scorecard: null,
  });

const envelope = <T extends z.ZodType>(data: T) =>
  z.looseObject({ success: z.literal(true), data });

// `remaining_seconds` and `vision_token` are phase 9 additions; older servers omit them.
const startSchema = envelope(
  z.looseObject({
    interview_id: id,
    session_id: id,
    ai: aiSchema,
    remaining_seconds: z.number().nonnegative().optional().catch(undefined),
    vision_token: z.string().min(1).optional().catch(undefined),
  }),
);

const replySchema = envelope(z.looseObject({ ai: aiSchema, scorecard: optionalScorecard }));

export type InterviewIds = { interviewId: string; sessionId: string };

export type StartedInterview = InterviewIds & {
  question: Question | null;
  questionNumber: number;
  total: number | null;
  remainingMs: number | null;
  visionToken: string | null;
};

export type ViolationDetail = { code: string; apps: string[] } | null;

// A repeated request with the same key gets the first one's answer from the server.
const idempotent = (key: string) => ({ headers: { "Idempotency-Key": key } });

export type AnswerReply = {
  next: Question | null;
  questionNumber: number | null;
  completed: boolean;
  scorecard: Scorecard | null;
};

const startPayload = (choice: RoleChoice | null) => {
  if (!choice || !choice.custom) return { is_custom_role: false };
  return {
    is_custom_role: true,
    selected_role: [choice.role],
    ...(choice.skills.length > 0 ? { manual_skills: choice.skills } : {}),
  };
};

export const createInterviewApi = (backend: AxiosInstance) => ({
  start: async (choice: RoleChoice | null, key: string): Promise<StartedInterview> => {
    const response = await backend.post<unknown>(`${BASE}/start/`, startPayload(choice), {
      timeout: START_TIMEOUT_MS,
      ...idempotent(key),
    });
    const { data } = startSchema.parse(response.data);
    return {
      interviewId: data.interview_id,
      sessionId: data.session_id,
      question: data.ai.question,
      questionNumber: data.ai.current_index ?? 1,
      total: data.ai.total_questions,
      remainingMs: data.remaining_seconds === undefined ? null : data.remaining_seconds * 1000,
      visionToken: data.vision_token ?? null,
    };
  },

  answer: async (
    ids: InterviewIds,
    input: AnswerInput,
    questionNumber: number,
  ): Promise<AnswerReply> => {
    const response = await backend.post<unknown>(
      `${BASE}/answer/`,
      { interview_id: ids.interviewId, session_id: ids.sessionId, ...answerBody(input) },
      {
        timeout: ANSWER_TIMEOUT_MS + expectedUploadMs(input),
        ...idempotent(`${ids.interviewId}:${questionNumber}`),
      },
    );
    const { data } = replySchema.parse(response.data);
    return {
      next: data.ai.next_question,
      questionNumber: data.ai.current_index,
      completed: data.ai.completed === true || data.ai.is_completed === true,
      scorecard: data.ai.scorecard ?? data.scorecard,
    };
  },

  // `reason` says how it ended; `answer` is the unsent draft, so it is not lost.
  autoSubmit: async (
    ids: InterviewIds,
    reason: string,
    draft: string,
    violation: ViolationDetail = null,
  ): Promise<{ scorecard: Scorecard | null; terminated: boolean }> => {
    const response = await backend.post<unknown>(
      `${BASE}/auto_submit/force/`,
      {
        interview_id: ids.interviewId,
        session_id: ids.sessionId,
        reason,
        ...(draft.trim() ? { answer: draft } : {}),
        ...(violation ? { violation_code: violation.code, violation_apps: violation.apps } : {}),
      },
      // Retries and a resend at the next sign-in get the first submission's answer.
      { timeout: ANSWER_TIMEOUT_MS, ...idempotent(`${ids.interviewId}:submit`) },
    );
    const { data } = replySchema.parse(response.data);
    return {
      scorecard: data.ai.scorecard ?? data.scorecard,
      terminated: data.ai.terminated === true,
    };
  },
});

export type InterviewApi = ReturnType<typeof createInterviewApi>;
