import type { AxiosInstance } from "axios";
import { z } from "zod";
import type { CandidateProfile } from "@shared/profile/profile.schema";
import type { FetchFn } from "./backend-client";

const PROFILE_PATH = "/user/v1/candidate_profile/";
const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
const PHOTO_TIMEOUT_MS = 15_000;

const optionalText = z
  .unknown()
  .optional()
  .transform((value) => (typeof value === "string" && value.trim() !== "" ? value.trim() : null));

// Number("") is 0 and Number(undefined) is NaN, so missing counts must be explicit.
const optionalCount = z
  .unknown()
  .optional()
  .transform((value) => {
    if (value === null || value === undefined || value === "") return null;
    const count = Number(value);
    return Number.isFinite(count) ? count : null;
  });

const profileBodySchema = z.looseObject({
  data: z
    .looseObject({
      name: optionalText,
      email: optionalText,
      phone_number: optionalText,
      role: optionalText,
      profile_photo: optionalText,
      interview_attempts_used: optionalCount,
      max_interviews_allowed: optionalCount,
      interview_attempts_remaining: optionalCount,
    })
    .default({
      name: null,
      email: null,
      phone_number: null,
      role: null,
      profile_photo: null,
      interview_attempts_used: null,
      max_interviews_allowed: null,
      interview_attempts_remaining: null,
    }),
});

export const toProfile = (body: unknown, fallbackName: string): CandidateProfile => {
  const data = profileBodySchema.parse(body).data;
  const used = data.interview_attempts_used ?? 0;
  const max = data.max_interviews_allowed ?? 0;
  return {
    name: data.name ?? fallbackName,
    email: data.email,
    phone: data.phone_number,
    role: data.role,
    photoUrl: data.profile_photo,
    attempts:
      max > 0
        ? { used, max, remaining: data.interview_attempts_remaining ?? Math.max(0, max - used) }
        : null,
  };
};

export const createProfileApi = (backend: AxiosInstance, fetch: FetchFn, allowHttp: boolean) => ({
  get: async (fallbackName: string): Promise<CandidateProfile> => {
    const response = await backend.get<unknown>(PROFILE_PATH);
    return toProfile(response.data, fallbackName);
  },

  // Fetched here so the renderer's CSP never has to allow the CDN.
  photo: async (url: string): Promise<string | null> => {
    const parsed = URL.parse(url);
    if (!parsed || !(parsed.protocol === "https:" || (allowHttp && parsed.protocol === "http:"))) {
      return null;
    }
    const response = await fetch(parsed.href, { signal: AbortSignal.timeout(PHOTO_TIMEOUT_MS) });
    const type = response.headers.get("content-type") ?? "";
    if (!response.ok || !/^image\/(png|jpeg|webp|gif)$/.test(type.split(";")[0] ?? "")) return null;
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.byteLength > PHOTO_MAX_BYTES) return null;
    return `data:${type.split(";")[0]};base64,${bytes.toString("base64")}`;
  },
});

export type ProfileApi = ReturnType<typeof createProfileApi>;
