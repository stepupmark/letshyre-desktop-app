import type { AxiosInstance } from "axios";
import { monthsFromYears } from "@shared/profile/experience";
import { DOCUMENT_KEYS, type CandidateProfile } from "@shared/profile/profile.schema";
import type { FetchFn } from "./backend-client";
import { fetchMedia } from "./media-fetch";
import { list, names, num, payload, record, str } from "./loose";

const PROFILE_PATH = "/user/v1/candidate_profile/";
const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
const PHOTO_TIMEOUT_MS = 15_000;
const PHOTO_TYPES = /^image\/(png|jpeg|webp|gif)$/;

const startsWith = (bytes: Uint8Array, signature: readonly number[], at = 0) =>
  signature.every((byte, index) => bytes[at + index] === byte);

const imageType = (bytes: Uint8Array): string | null => {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (startsWith(bytes, [0x47, 0x49, 0x46, 0x38])) return "image/gif";
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8))
    return "image/webp";
  return null;
};

// Address parts often repeat the city.
const addressOf = (raw: unknown): string | null => {
  if (typeof raw === "string") return str(raw);
  const parts = Object.values(record(raw))
    .map(str)
    .filter((part): part is string => part !== null);
  return parts.length > 0 ? [...new Set(parts)].join(", ") : null;
};

const attemptsOf = (data: Record<string, unknown>): CandidateProfile["attempts"] => {
  const used = num(data["interview_attempts_used"]) ?? 0;
  const max = num(data["max_interviews_allowed"]) ?? 0;
  if (max <= 0) return null;
  const remaining = num(data["interview_attempts_remaining"]) ?? Math.max(0, max - used);
  return { used, max, remaining };
};

const experienceOf = (raw: unknown): number | null =>
  typeof raw === "number" || typeof raw === "string" ? monthsFromYears(raw) : null;

const certificationsOf = (raw: unknown): CandidateProfile["certifications"] =>
  list(raw).flatMap((item) => {
    const award = record(item);
    const title = str(item) ?? str(award["name"]) ?? str(award["title"]);
    return title ? [{ title, issuer: str(award["issuer"]) }] : [];
  });

export const toProfile = (body: unknown, fallbackName: string): CandidateProfile => {
  const data = record(payload(body));
  const phone = str(
    typeof data["phone_number"] === "number" ? String(data["phone_number"]) : data["phone_number"],
  );
  return {
    name: str(data["name"]) ?? fallbackName,
    role: str(data["role"]),
    email: str(data["email"]),
    phone: phone && !phone.startsWith("+") ? `+91 ${phone}` : phone,
    photoUrl: str(data["profile_photo"]),
    location: str(data["location"]),
    address: addressOf(data["address"]),
    verified: data["is_verified"] === true,
    profileComplete: data["is_profile"] === true,
    experienceMonths: experienceOf(data["total_experience_years"]),
    company: str(data["present_or_last_working_company"]),
    lastDay: str(data["last_day_of_working"]),
    pay: {
      current: num(data["current_ctc"]),
      expected: num(data["expected_ctc"]),
      desired: num(data["desired_ctc"]),
    },
    industry: str(data["preferred_industry"]),
    places: names(data["preferred_locations"]),
    skills: names(data["skills"]),
    experience: list(data["experience"]).map((item) => {
      const job = record(item);
      return {
        role: str(job["role"]),
        company: str(job["company"]),
        duration: str(job["duration"]),
        description: str(job["description"]),
      };
    }),
    education: list(data["education"]).map((item) => {
      const school = record(item);
      return {
        institution: str(school["institution"]),
        degree: str(school["degree"]),
        duration: str(school["duration"]),
      };
    }),
    projects: list(data["projects"]).map((item) => {
      const project = record(item);
      return {
        title: str(project["title"]) ?? str(project["name"]),
        description: str(project["description"]),
      };
    }),
    certifications: certificationsOf(data["certifications"]),
    documents: DOCUMENT_KEYS.filter((key) => str(data[key]) !== null),
    attempts: attemptsOf(data),
  };
};

export const createProfileApi = (
  backend: AxiosInstance,
  fetch: FetchFn,
  allowHttp: boolean,
  origins?: ReadonlySet<string>,
) => ({
  get: async (fallbackName: string): Promise<CandidateProfile> => {
    const response = await backend.get<unknown>(PROFILE_PATH);
    return toProfile(response.data, fallbackName);
  },

  photo: async (url: string): Promise<string | null> => {
    const media = await fetchMedia(fetch, url, {
      allowHttp,
      ...(origins && { origins }),
      maxBytes: PHOTO_MAX_BYTES,
      types: PHOTO_TYPES,
      timeoutMs: PHOTO_TIMEOUT_MS,
      sniff: imageType,
    });
    return media && `data:${media.type};base64,${Buffer.from(media.bytes).toString("base64")}`;
  },
});

export type ProfileApi = ReturnType<typeof createProfileApi>;
