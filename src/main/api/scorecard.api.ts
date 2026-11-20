import { isAxiosError, type AxiosInstance } from "axios";
import {
  METRIC_KEYS,
  SECTION_KEYS,
  type Scorecard,
  type ScorecardItem,
} from "@shared/scorecard/scorecard.schema";
import type { FetchFn } from "./backend-client";
import { list, names, num, payload, record, str, strings } from "./loose";

const PATH = "/user/v1/candidate_scorecard/";
// A spoken answer runs a few minutes at most.
const AUDIO_MAX_BYTES = 25 * 1024 ** 2;
const AUDIO_TIMEOUT_MS = 30_000;
const AUDIO_TYPES = /^(audio\/[\w.+-]+|video\/webm)$/;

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

export const createScorecardApi = (backend: AxiosInstance, fetch: FetchFn, allowHttp: boolean) => ({
  // No interviews yet comes back as a 404.
  list: async (): Promise<ScorecardItem[]> => {
    try {
      const response = await backend.get<unknown>(PATH);
      return toScorecardItems(response.data);
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 404) return [];
      throw error;
    }
  },

  get: async (id: string) => {
    const response = await backend.get<unknown>(`${PATH}${encodeURIComponent(id)}/`);
    return parseScorecard(response.data);
  },

  // Fetched here, like the profile photo, so the page's CSP never allows the storage host.
  audio: async (url: string): Promise<{ type: string; bytes: Uint8Array<ArrayBuffer> } | null> => {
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
});

export type ScorecardApi = ReturnType<typeof createScorecardApi>;
