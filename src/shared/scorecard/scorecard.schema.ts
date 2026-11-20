import { z } from "zod";

// What main sends the score card pages, already cleaned up from the API's loose shapes.

const text = z.string().nullable();

export const scorecardItemSchema = z.strictObject({
  id: z.string(),
  role: text,
  score: z.number().nullable(),
  takenAt: text,
  skills: z.array(z.string()),
});

export type ScorecardItem = z.infer<typeof scorecardItemSchema>;

export const SECTION_KEYS = ["mcq", "pseudocode_mcq", "coding", "typing", "audio"] as const;

export const METRIC_KEYS = [
  "clarity",
  "relevance",
  "confidence",
  "depth_of_thought",
  "key_concept_coverage",
] as const;

export const QUESTION_KINDS = ["mcq", "coding", "typing", "audio", "other"] as const;

export const scorecardSchema = z.strictObject({
  role: text,
  score: z.number().nullable(),
  takenAt: text,
  metrics: z.partialRecord(z.enum(METRIC_KEYS), z.number().nullable()),
  sections: z.array(
    z.strictObject({
      key: z.enum(SECTION_KEYS),
      score: z.number(),
      count: z.number(),
      correct: z.number(),
    }),
  ),
  strengths: z.array(z.string()),
  improve: z.array(z.string()),
  questions: z.array(
    z.strictObject({
      kind: z.enum(QUESTION_KINDS),
      text: z.string(),
      answer: z.string(),
      options: z.array(z.string()),
      isCorrect: z.boolean().nullable(),
      // Only when the server allows correct answers to be shown (N14).
      correctAnswer: text,
      feedback: text,
      hasAudio: z.boolean(),
    }),
  ),
});

export type Scorecard = z.infer<typeof scorecardSchema>;

export type ScoreBand = "strong" | "partial" | "low";

// The cut-offs the website and employers use.
export const bandOf = (score: number): ScoreBand =>
  score >= 70 ? "strong" : score >= 40 ? "partial" : "low";
