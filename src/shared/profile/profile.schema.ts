import { z } from "zod";

const text = z.string().nullable();

export const DOCUMENT_KEYS = [
  "resume",
  "experience_letter",
  "resignation_letter",
  "notice_period_prof",
  "present_offer",
] as const;

// The candidate's profile as main cleans it up from the API's loose shapes.
export const candidateProfileSchema = z.strictObject({
  name: z.string(),
  role: text,
  email: text,
  phone: text,
  photoUrl: text,
  location: text,
  address: text,
  verified: z.boolean(),
  // Only a complete profile may take the real interview; practice is open either way.
  profileComplete: z.boolean(),
  experienceMonths: z.number().nullable(),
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
  certifications: z.array(z.strictObject({ title: z.string(), issuer: text })),
  // Which files are uploaded; their links stay in main.
  documents: z.array(z.enum(DOCUMENT_KEYS)),
  attempts: z.strictObject({ used: z.number(), max: z.number(), remaining: z.number() }).nullable(),
});

export type CandidateProfile = z.infer<typeof candidateProfileSchema>;
