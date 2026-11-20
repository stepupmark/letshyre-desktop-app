import type { AxiosInstance } from "axios";
import type { CandidateProfile } from "@shared/profile/profile.schema";
import type { FetchFn } from "./backend-client";
import { list, names, num, payload, record, str } from "./loose";

const PROFILE_PATH = "/user/v1/candidate_profile/";
const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
const PHOTO_TIMEOUT_MS = 15_000;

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

export const toProfile = (body: unknown, fallbackName: string): CandidateProfile => {
  const data = record(payload(body));
  const phone = str(String(data["phone_number"] ?? ""));
  return {
    name: str(data["name"]) ?? fallbackName,
    role: str(data["role"]),
    email: str(data["email"]),
    phone: phone && !phone.startsWith("+") ? `+91 ${phone}` : phone,
    photoUrl: str(data["profile_photo"]),
    location: str(data["location"]),
    address: addressOf(data["address"]),
    verified: data["is_verified"] === true,
    years: num(data["total_experience_years"]),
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
    certifications: names(data["certifications"]),
    attempts: attemptsOf(data),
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
