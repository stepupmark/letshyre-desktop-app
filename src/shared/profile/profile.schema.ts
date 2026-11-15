import { z } from "zod";

export const candidateProfileSchema = z.strictObject({
  name: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  role: z.string().nullable(),
  photoUrl: z.string().nullable(),
  attempts: z.strictObject({ used: z.number(), max: z.number(), remaining: z.number() }).nullable(),
});

export type CandidateProfile = z.infer<typeof candidateProfileSchema>;
