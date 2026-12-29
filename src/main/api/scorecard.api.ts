import { isAxiosError, type AxiosInstance } from "axios";
import {
  METRIC_KEYS,
  SECTION_KEYS,
  type Scorecard,
  type ScorecardItem,
} from "@shared/scorecard/scorecard.schema";
import type { FetchFn } from "./backend-client";
import { list, names, num, payload, record, str, strings } from "./loose";
import { fetchMedia } from "./media-fetch";

const PATH = "/user/v1/candidate_scorecard/";
// A spoken answer runs a few minutes at most.
const AUDIO_MAX_BYTES = 25 * 1024 ** 2;
const AUDIO_TIMEOUT_MS = 30_000;
const AUDIO_TYPES = /^(audio\/[\w.+-]+|video\/webm)$/;

const scoreOf = (value: unknown): number | null => {
  const n = num(value);
  return n === null ? null : Math.min(100, Math.max(0, n));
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
        takenAt: str(item["created_at"]),
        skills: names(item["candidate_skills"]),
      };
    })
    .filter((item): item is ScorecardItem => item !== null)
    .toSorted((a, b) => timeOf(b) - timeOf(a));
};

const KINDS: Record<string, Scorecard["questions"][number]["kind"]> = {
  MCQ: "mcq",
  MCQ_PSEUDOCODE: "pseudocode",
  PSEUDOCODE_MCQ: "pseudocode",
  CODING: "coding",
  TYPING: "typing",
  AUDIO: "audio",
};

type SectionKey = (typeof SECTION_KEYS)[number];
type Question = Scorecard["questions"][number];

// The API sends "0 correct" for coding, written and spoken answers nobody marked.
const isMarked = (key: SectionKey, questions: Question[]): boolean =>
  key === "mcq" ||
  key === "pseudocode_mcq" ||
  questions.some((q) => q.kind === key && q.isCorrect !== null);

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
  const questions: Scorecard["questions"] = [];
  const audio: (string | null)[] = [];
  let answered = 0;
  for (const raw of list(scores["question_breakdown"])) {
    const q = record(raw);
    const type = (str(q["type"]) ?? "").toUpperCase();
    const answer = typeof q["answer_provided"] === "string" ? q["answer_provided"] : "";
    const kind = KINDS[type] ?? "other";
    const recording = kind === "audio" ? str(q["candidate_audio_file_url"]) : null;
    audio.push(recording);
    questions.push({
      kind,
      text: str(q["question_text"]) ?? "",
      answer,
      options: kind === "mcq" || kind === "pseudocode" ? strings(q["options"]) : [],
      isCorrect: typeof q["is_correct"] === "boolean" ? q["is_correct"] : null,
      correctAnswer: showCorrect ? str(q["correct_answer"]) : null,
      feedback: str(q["feedback"]),
      hasAudio: recording !== null,
    });
    if (type === "AUDIO" ? q["is_dummy_audio"] !== true : answer !== "") {
      answered = questions.length;
    }
  }
  // Questions never reached are dropped; one skipped on the way stays.
  questions.length = answered;
  audio.length = answered;

  const summary = record(scores["section_summary"]);
  const sections = SECTION_KEYS.flatMap((key) => {
    const section = record(summary[key]);
    const count = num(section["count"]) ?? 0;
    if (count <= 0) return [];
    const correct = isMarked(key, questions) ? num(section["correct"]) : null;
    return [{ key, count, correct, score: scoreOf(section["section_score"]) }];
  });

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

export const createScorecardApi = (
  backend: AxiosInstance,
  fetch: FetchFn,
  allowHttp: boolean,
  origins?: ReadonlySet<string>,
) => ({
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

  audio: (url: string) =>
    fetchMedia(fetch, url, {
      allowHttp,
      ...(origins && { origins }),
      maxBytes: AUDIO_MAX_BYTES,
      types: AUDIO_TYPES,
      timeoutMs: AUDIO_TIMEOUT_MS,
    }),
});

export type ScorecardApi = ReturnType<typeof createScorecardApi>;
