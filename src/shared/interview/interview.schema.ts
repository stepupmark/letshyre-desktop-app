import { z } from "zod";

export const QUESTION_KINDS = ["mcq", "typing", "code", "voice"] as const;

export type QuestionKind = (typeof QUESTION_KINDS)[number];

const kindOf = (type: string): QuestionKind => {
  switch (type.toUpperCase()) {
    case "MCQ":
      return "mcq";
    case "VOICE":
    case "AUDIO":
      return "voice";
    case "CODE":
    case "CODING":
    case "PSEUDO_CODE":
    case "PSEUDOCODE_MCQ":
    case "SUDO_CODE":
      return "code";
    default:
      return "typing";
  }
};

const text = z
  .unknown()
  .optional()
  .transform((value) => (typeof value === "string" ? value : ""));

const strings = z
  .unknown()
  .optional()
  .transform((value) =>
    Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [],
  );

// The server also sends options as numbers, booleans or objects holding their text.
const optionText = (option: unknown): string => {
  if (typeof option === "string") return option;
  if (typeof option === "number" || typeof option === "boolean") return String(option);
  if (typeof option !== "object" || option === null) return "";
  const fields = new Map<string, unknown>(Object.entries(option));
  for (const key of ["text", "label", "option", "value"]) {
    const field = fields.get(key);
    if (typeof field !== "object" && field !== undefined) return optionText(field);
  }
  return "";
};

const optionTexts = z
  .unknown()
  .optional()
  .transform((value) => (Array.isArray(value) ? value.map(optionText).filter(Boolean) : []));

// What the API sends, tolerant of missing fields, normalised for the screens.
export const apiQuestionSchema = z
  .looseObject({
    type: text,
    text,
    question: text,
    options: optionTexts,
    code_snippet: text,
  })
  .transform((raw) => ({
    kind: kindOf(raw.type),
    type: raw.type,
    text: raw.text || raw.question,
    options: raw.options,
    codeSnippet: raw.code_snippet || null,
  }));

export const questionSchema = z.strictObject({
  kind: z.enum(QUESTION_KINDS),
  type: z.string(),
  text: z.string(),
  options: z.array(z.string()),
  codeSnippet: z.string().nullable(),
});

export type Question = z.infer<typeof questionSchema>;

const score = z
  .unknown()
  .optional()
  .transform((value) => (typeof value === "number" && Number.isFinite(value) ? value : null));

export const scorecardSchema = z.looseObject({
  overall_score: score,
  // Correct answers show only when the server says so, so retries cannot collect the bank.
  show_correct_answers: z.boolean().optional().catch(undefined),
  comm_metrics: z
    .looseObject({
      clarity: score,
      confidence: score,
      relevance: score,
      depth_of_thought: score,
      key_concept_coverage: score,
    })
    .catch({
      clarity: null,
      confidence: null,
      relevance: null,
      depth_of_thought: null,
      key_concept_coverage: null,
    }),
  strengths: strings,
  areas_for_improvement: strings,
  recommendations: strings,
  question_breakdown: z
    .array(
      z.looseObject({
        question_number: score,
        type: text,
        question_text: text,
        answer_provided: text,
        correct_answer: text,
        code_snippet: text,
        is_correct: z
          .unknown()
          .optional()
          .transform((value) => (typeof value === "boolean" ? value : null)),
        audio_file_provided: z
          .unknown()
          .optional()
          .transform((value) => value === true),
      }),
    )
    .catch([]),
});

export type Scorecard = z.infer<typeof scorecardSchema>;

export const TEXT_ANSWER_MAX = 20_000;
export const CODE_ANSWER_MAX = 10_000;

const voiceTakeSchema = z.strictObject({
  audio: z.instanceof(Uint8Array).refine((bytes) => bytes.byteLength <= 25 * 1024 * 1024),
  mimeType: z.string().regex(/^audio\/[\w.+-]+(;\s*codecs=[\w.,-]+)?$/),
});

export type VoiceTake = z.infer<typeof voiceTakeSchema>;

// Answers as the renderer sends them. Voice answers carry the recording itself.
export const answerInputSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("text"),
    answer: z.string().trim().min(1).max(TEXT_ANSWER_MAX),
    // How the answer was typed: edits, the largest single insert, and time to the first edit.
    typing: z
      .strictObject({
        edits: z.number().int().min(0),
        largestInsert: z.number().int().min(0),
        firstEditMs: z.number().int().min(0).nullable(),
      })
      .optional(),
  }),
  // `quiet`: hardly any speech was heard in it, and the candidate sent it anyway.
  voiceTakeSchema.extend({ kind: z.literal("audio"), quiet: z.boolean().optional() }),
  // A voice question left unanswered because no microphone worked.
  z.strictObject({ kind: z.literal("skip") }),
]);

export type AnswerInput = z.infer<typeof answerInputSchema>;

// Tagged with the question, so a late save never lands on the next one.
export const draftInputSchema = z.strictObject({
  questionNumber: z.number().int().min(1),
  text: z.string().max(TEXT_ANSWER_MAX),
});

export type DraftInput = z.infer<typeof draftInputSchema>;

// A finished take that has not been sent yet; null when the candidate starts a new one.
export const voiceDraftInputSchema = z.strictObject({
  questionNumber: z.number().int().min(1),
  take: voiceTakeSchema.nullable(),
});

export type VoiceDraftInput = z.infer<typeof voiceDraftInputSchema>;
