import { z } from "zod";

// What main sends the account pages, already cleaned up from the API's loose shapes.

const text = z.string().nullable();

export const fullProfileSchema = z.strictObject({
  name: z.string(),
  headline: text,
  email: text,
  phone: text,
  location: text,
  address: text,
  verified: z.boolean(),
  years: z.number().nullable(),
  company: text,
  lastDay: text,
  // Lakhs per annum, as the API stores them.
  pay: z.strictObject({
    current: z.number().nullable(),
    expected: z.number().nullable(),
    desired: z.number().nullable(),
  }),
  industry: text,
  places: z.array(z.string()),
  skills: z.array(z.string()),
  experience: z.array(
    z.strictObject({ role: text, company: text, duration: text, description: text }),
  ),
  education: z.array(z.strictObject({ institution: text, degree: text, duration: text })),
  projects: z.array(z.strictObject({ title: text, description: text })),
  certifications: z.array(z.string()),
  attempts: z.strictObject({ used: z.number(), max: z.number() }).nullable(),
});

export type FullProfile = z.infer<typeof fullProfileSchema>;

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

export const RESET_ERRORS = [
  "incorrect",
  "expired",
  "sessionLost",
  "tooManyCodes",
  "rateLimited",
  "sendFailed",
  "saveFailed",
  "network",
  "server",
] as const;

export type ResetError = (typeof RESET_ERRORS)[number];

export const resetResultSchema = z.discriminatedUnion("ok", [
  z.strictObject({ ok: z.literal(true) }),
  z.strictObject({ ok: z.literal(false), error: z.enum(RESET_ERRORS) }),
]);

export type ResetResult = z.infer<typeof resetResultSchema>;
