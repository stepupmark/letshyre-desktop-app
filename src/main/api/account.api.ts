import { isAxiosError, type AxiosInstance } from "axios";
import type { FetchFn } from "./backend-client";
import { z } from "zod";
import {
  METRIC_KEYS,
  SECTION_KEYS,
  type FullProfile,
  type ResetError,
  type Scorecard,
  type ScorecardItem,
} from "@shared/account/account.schema";

// The same endpoints the website's candidate pages and reset flow use.
const PATHS = {
  sendCode: "/commonapp/v1/send_otp/",
  verifyCode: "/commonapp/v1/verify_otp/",
  reset: "/user/v1/forgot_password/",
  profile: "/user/v1/candidate_profile/",
  scorecards: "/user/v1/candidate_scorecard/",
};
const RESET_PURPOSE = "Forgot Password";
const TIMEOUT_MS = 15_000;
// A spoken answer runs a few minutes at most.
const AUDIO_MAX_BYTES = 25 * 1024 ** 2;
const AUDIO_TIMEOUT_MS = 30_000;
const AUDIO_TYPES = /^(audio\/[\w.+-]+|video\/webm)$/;

const str = (value: unknown): string | null =>
  typeof value === "string" && value.trim() !== "" ? value.trim() : null;

const num = (value: unknown): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

const record = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? { ...value } : {};

// Older profiles store their lists as JSON strings.
const list = (value: unknown): unknown[] => {
  if (typeof value === "string") {
    try {
      const parsed: unknown = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return Array.isArray(value) ? value : [];
};

const nameOf = (item: unknown): string | null =>
  typeof item === "string" ? str(item) : (str(record(item)["name"]) ?? str(record(item)["title"]));

const names = (value: unknown): string[] => [
  ...new Set(
    list(value)
      .map(nameOf)
      .filter((name): name is string => name !== null),
  ),
];

// The API wraps most replies in { success, data }.
const payload = (body: unknown): unknown => {
  const wrapped = record(body);
  return "data" in wrapped ? wrapped["data"] : body;
};

// Address parts often repeat the city.
const addressOf = (raw: unknown): string | null => {
  if (typeof raw === "string") return str(raw);
  const parts = Object.values(record(raw))
    .map(str)
    .filter((part): part is string => part !== null);
  return parts.length > 0 ? [...new Set(parts)].join(", ") : null;
};

export const toFullProfile = (body: unknown, fallbackName: string): FullProfile => {
  const data = record(payload(body));
  const used = num(data["interview_attempts_used"]);
  const max = num(data["max_interviews_allowed"]);
  const phone = str(String(data["phone_number"] ?? ""));
  return {
    name: str(data["name"]) ?? fallbackName,
    headline: str(data["role"]),
    email: str(data["email"]),
    phone: phone && !phone.startsWith("+") ? `+91 ${phone}` : phone,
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
    attempts: used !== null && max !== null && max > 0 ? { used: Math.min(used, max), max } : null,
  };
};

const scoreOf = (value: unknown): number | null => {
  const n = num(value);
  return n === null ? null : Math.min(100, Math.max(0, Math.round(n)));
};

const roleOf = (data: Record<string, unknown>): string | null =>
  str(record(data["category_scores"])["candidate_role"]) ?? str(data["candidate_role"]);

const timeOf = (item: ScorecardItem): number => {
  const time = Date.parse(item.takenAt ?? "");
  return Number.isNaN(time) ? 0 : time;
};

export const toScorecardItems = (body: unknown): ScorecardItem[] => {
  const data = payload(body);
  const rows = Array.isArray(data) ? data : list(record(data)["results"]);
  return rows
    .map((row): ScorecardItem | null => {
      const item = record(row);
      const id = item["id"];
      if (typeof id !== "string" && typeof id !== "number") return null;
      return {
        id: String(id),
        role: roleOf(item),
        score: scoreOf(item["overall_score"]),
        takenAt: str(item["created_at"]),
        skills: names(item["candidate_skills"]),
      };
    })
    .filter((item): item is ScorecardItem => item !== null)
    .toSorted((a, b) => timeOf(b) - timeOf(a));
};

const KINDS: Record<string, Scorecard["questions"][number]["kind"]> = {
  MCQ: "mcq",
  MCQ_PSEUDOCODE: "mcq",
  PSEUDOCODE_MCQ: "mcq",
  CODING: "coding",
  TYPING: "typing",
  AUDIO: "audio",
};

const strings = (value: unknown): string[] =>
  list(value)
    .map(str)
    .filter((item): item is string => item !== null);

const isMetric = (key: string): key is (typeof METRIC_KEYS)[number] =>
  (METRIC_KEYS as readonly string[]).includes(key);

// The report for the page, and each question's recording URL, which stays in main.
export const parseScorecard = (body: unknown): { report: Scorecard; audio: (string | null)[] } => {
  const data = record(payload(body));
  const scores = record(data["category_scores"]);
  const showCorrect =
    data["show_correct_answers"] === true || scores["show_correct_answers"] === true;
  const metrics: Scorecard["metrics"] = {};
  for (const [key, value] of Object.entries(record(scores["comm_metrics"]))) {
    if (isMetric(key)) metrics[key] = scoreOf(value);
  }
  const summary = record(scores["section_summary"]);
  const sections = SECTION_KEYS.flatMap((key) => {
    const section = record(summary[key]);
    const count = num(section["count"]) ?? 0;
    return count > 0
      ? [
          {
            key,
            count,
            score: scoreOf(section["section_score"]) ?? 0,
            correct: num(section["correct"]) ?? 0,
          },
        ]
      : [];
  });

  // An interview that ended early stops at the first unanswered question, so it doesn't read
  // as a row of zeros.
  const questions: Scorecard["questions"] = [];
  const audio: (string | null)[] = [];
  for (const raw of list(scores["question_breakdown"])) {
    const q = record(raw);
    const type = String(q["type"] ?? "").toUpperCase();
    const answer = typeof q["answer_provided"] === "string" ? q["answer_provided"] : "";
    if (type === "AUDIO" ? q["is_dummy_audio"] === true : answer === "") break;
    const kind = KINDS[type] ?? "other";
    const recording = kind === "audio" ? str(q["candidate_audio_file_url"]) : null;
    audio.push(recording);
    questions.push({
      kind,
      text: str(q["question_text"]) ?? "",
      answer,
      options: kind === "mcq" ? strings(q["options"]) : [],
      isCorrect: typeof q["is_correct"] === "boolean" ? q["is_correct"] : null,
      correctAnswer: showCorrect ? str(q["correct_answer"]) : null,
      feedback: str(q["feedback"]),
      hasAudio: recording !== null,
    });
  }

  const report: Scorecard = {
    role: roleOf(data),
    score: scoreOf(data["overall_score"]),
    takenAt: str(data["created_at"]),
    metrics,
    sections,
    strengths: strings(scores["strengths"]),
    improve: strings(scores["areas_for_improvement"]),
    questions,
  };
  return { report, audio };
};

export const toScorecard = (body: unknown): Scorecard => parseScorecard(body).report;

// Exact backend messages, lower-cased without punctuation, then keyword fallbacks.
const MESSAGES: Record<string, ResetError | "noAccount"> = {
  "the entered otp is incorrect please try again": "incorrect",
  "incorrect otp please try again": "incorrect",
  "the otp has expired please request a new one": "expired",
  "invalid or unverified otp for email": "sessionLost",
  "no account found with this email address": "noAccount",
};

const messageOf = (body: unknown): string => {
  const data = record(body);
  const raw = str(data["message"]) ?? str(data["detail"]) ?? str(data["error"]) ?? "";
  return raw
    .toLowerCase()
    .replaceAll(/[^\w\s]/g, "")
    .replaceAll(/\s+/g, " ")
    .trim();
};

// A few endpoints answer 200 with { success: false, message }.
class Refused extends Error {
  constructor(readonly body: unknown) {
    super("refused");
  }
}

const fromMessage = (
  body: unknown,
  status: number,
  fallback: ResetError,
): ResetError | "noAccount" => {
  const message = messageOf(body);
  const known = MESSAGES[message];
  if (known) return known;
  if (message.includes("otp") && message.includes("expired")) return "expired";
  if (message.includes("otp") && (message.includes("incorrect") || message.includes("invalid")))
    return "incorrect";
  if (message.includes("no account") && message.includes("email")) return "noAccount";
  return status >= 500 ? "server" : fallback;
};

// The fallback belongs to the step: a refusal we can't read is not a wrong code.
export const resetErrorOf = (error: unknown, fallback: ResetError): ResetError | "noAccount" => {
  if (error instanceof Refused) return fromMessage(error.body, 400, fallback);
  if (!isAxiosError(error)) return "server";
  if (!error.response) return "network";
  if (error.response.status === 429) return "rateLimited";
  return fromMessage(error.response.data, error.response.status, fallback);
};

const sessionKeySchema = z.union([
  z.looseObject({ otp_session_key: z.string().min(1) }).transform((d) => d.otp_session_key),
  z.looseObject({ session_key: z.string().min(1) }).transform((d) => d.session_key),
]);

// Stops at the cap, since a chunked reply has no length to check up front.
const readCapped = async (
  response: Response,
  max: number,
): Promise<Uint8Array<ArrayBuffer> | null> => {
  const reader = response.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
};

export const createAccountApi = (
  http: AxiosInstance,
  backend: AxiosInstance,
  fetch: FetchFn,
  allowHttp: boolean,
) => {
  const post = async (path: string, body: Record<string, unknown>): Promise<unknown> => {
    const response = await http.post<unknown>(path, body, { timeout: TIMEOUT_MS });
    if (record(response.data)["success"] === false) throw new Refused(response.data);
    return response.data;
  };

  return {
    sendResetCode: async (email: string): Promise<string> => {
      const body = await post(PATHS.sendCode, { email, otp_type: RESET_PURPOSE });
      return sessionKeySchema.parse(payload(body) ?? body);
    },

    verifyResetCode: async (email: string, key: string, code: string): Promise<void> => {
      await post(PATHS.verifyCode, {
        email,
        otp_session_key: key,
        otp: code,
        otp_type: RESET_PURPOSE,
      });
    },

    resetPassword: async (email: string, key: string, password: string): Promise<void> => {
      await post(PATHS.reset, {
        email,
        otp_session_key: key,
        new_password: password,
        confirm_password: password,
      });
    },

    profile: async (fallbackName: string): Promise<FullProfile> => {
      const response = await backend.get<unknown>(PATHS.profile);
      return toFullProfile(response.data, fallbackName);
    },

    // No interviews yet comes back as a 404.
    scorecards: async (): Promise<ScorecardItem[]> => {
      try {
        const response = await backend.get<unknown>(PATHS.scorecards);
        return toScorecardItems(response.data);
      } catch (error) {
        if (isAxiosError(error) && error.response?.status === 404) return [];
        throw error;
      }
    },

    scorecard: async (id: string) => {
      const response = await backend.get<unknown>(`${PATHS.scorecards}${encodeURIComponent(id)}/`);
      return parseScorecard(response.data);
    },

    // Fetched here, like the profile photo, so the page's CSP never allows the storage host.
    audio: async (
      url: string,
    ): Promise<{ type: string; bytes: Uint8Array<ArrayBuffer> } | null> => {
      const parsed = URL.parse(url);
      if (!parsed || !(parsed.protocol === "https:" || (allowHttp && parsed.protocol === "http:")))
        return null;
      const response = await fetch(parsed.href, { signal: AbortSignal.timeout(AUDIO_TIMEOUT_MS) });
      const type = (response.headers.get("content-type") ?? "").split(";")[0]?.trim() ?? "";
      const size = Number(response.headers.get("content-length") ?? 0);
      if (!response.ok || !AUDIO_TYPES.test(type) || size > AUDIO_MAX_BYTES) return null;
      const bytes = await readCapped(response, AUDIO_MAX_BYTES);
      return bytes ? { type, bytes } : null;
    },
  };
};

export type AccountApi = ReturnType<typeof createAccountApi>;
