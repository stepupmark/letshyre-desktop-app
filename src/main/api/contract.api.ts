import { isAxiosError, type AxiosInstance } from "axios";
import { z } from "zod";
import type { InterviewIds } from "./interview.api";

// The endpoints the audit plan's phase 9 asks the backend for. None exist yet: the paths
// and fields are a proposal. A 404 means "not built yet" and switches that feature off for
// the rest of the run, so the client can ship first.
const BASE = "/user/v1/candidate/interview/ai";
const PATHS = {
  heartbeat: `${BASE}/heartbeat/`,
  events: `${BASE}/events/`,
  rules: `${BASE}/rules/`,
  journal: `${BASE}/journal/`,
  evidence: `${BASE}/evidence/`,
  allowedVersion: "/user/v1/desktop/allowed_version/",
  // Takes a throwaway upload and discards it, for "Check my computer".
  uplink: "/user/v1/desktop/uplink_test/",
};
const TIMEOUT_MS = 8000;
const UPLOAD_TIMEOUT_MS = 60_000;

export const UNSUPPORTED = "unsupported" as const;

const isMissing = (error: unknown) => isAxiosError(error) && error.response?.status === 404;

// Resolves to UNSUPPORTED when the endpoint does not exist; other failures throw.
const optional = async <T>(call: () => Promise<T>): Promise<T | typeof UNSUPPORTED> => {
  try {
    return await call();
  } catch (error) {
    if (isMissing(error)) return UNSUPPORTED;
    throw error;
  }
};

const seconds = z
  .unknown()
  .optional()
  .transform((value) => (typeof value === "number" && value >= 0 ? value * 1000 : null));

const heartbeatReplySchema = z
  .looseObject({
    remaining_seconds: seconds,
    data: z.looseObject({ remaining_seconds: seconds }).optional(),
  })
  .transform((body) => ({ remainingMs: body.data?.remaining_seconds ?? body.remaining_seconds }));

export const RULE_MODES = ["terminate", "strike", "flag"] as const;

export type RuleMode = (typeof RULE_MODES)[number];

const positive = z.number().positive().optional().catch(undefined);

const rulesSchema = z
  .unknown()
  .transform((body) =>
    typeof body === "object" && body !== null && "data" in body ? body.data : body,
  )
  .pipe(
    z.looseObject({
      strikes: positive,
      disconnects: positive,
      face_in_a_row: positive,
      face_total: positive,
      held_seconds: positive,
      duration_minutes: positive,
      rule_modes: z.record(z.string(), z.enum(RULE_MODES)).optional().catch(undefined),
      // Whether a candidate with an assigned role may pick another; locked when absent.
      allow_role_change: z.boolean().optional().catch(undefined),
      accommodations: z
        .looseObject({
          assistive_technology: z.boolean().optional().catch(undefined),
          time_multiplier: z.number().min(1).max(3).optional().catch(undefined),
        })
        .optional()
        .catch(undefined),
    }),
  );

export type ServerRules = z.infer<typeof rulesSchema>;

export type Heartbeat = {
  strikes: number;
  remainingMs: number;
  questionNumber: number;
  codes: string[];
};

export const createContractApi = (backend: AxiosInstance) => ({
  heartbeat: (ids: InterviewIds, beat: Heartbeat) =>
    optional(async () => {
      const response = await backend.post<unknown>(
        PATHS.heartbeat,
        {
          interview_id: ids.interviewId,
          session_id: ids.sessionId,
          strikes: beat.strikes,
          remaining_seconds: Math.round(beat.remainingMs / 1000),
          question_number: beat.questionNumber,
          codes: beat.codes,
        },
        { timeout: TIMEOUT_MS },
      );
      return heartbeatReplySchema.parse(response.data ?? {});
    }),

  events: (ids: InterviewIds, events: readonly Record<string, unknown>[]) =>
    optional(async () => {
      await backend.post(
        PATHS.events,
        { interview_id: ids.interviewId, session_id: ids.sessionId, events },
        { timeout: TIMEOUT_MS },
      );
    }),

  rules: () =>
    optional(async () => {
      const response = await backend.get<unknown>(PATHS.rules, { timeout: TIMEOUT_MS });
      return rulesSchema.parse(response.data);
    }),

  uploadJournal: (ids: InterviewIds, lines: string) =>
    optional(async () => {
      const form = new FormData();
      form.append("session_id", ids.sessionId);
      form.append("journal", new Blob([lines], { type: "application/x-ndjson" }), "journal.ndjson");
      await backend.postForm(PATHS.journal, form, { timeout: UPLOAD_TIMEOUT_MS });
    }),

  uploadEvidence: (sessionId: string, name: string, jpeg: Uint8Array) =>
    optional(async () => {
      const form = new FormData();
      form.append("session_id", sessionId);
      form.append("frame", new Blob([new Uint8Array(jpeg)], { type: "image/jpeg" }), name);
      await backend.postForm(PATHS.evidence, form, { timeout: UPLOAD_TIMEOUT_MS });
    }),

  // Megabits per second for one upload of `bytes`, sent the way recording chunks are.
  uplinkTest: (bytes: Uint8Array) =>
    optional(async () => {
      const form = new FormData();
      form.append("probe", new Blob([new Uint8Array(bytes)], { type: "video/webm" }), "probe.webm");
      const started = performance.now();
      await backend.postForm(PATHS.uplink, form, { timeout: UPLOAD_TIMEOUT_MS });
      const elapsed = Math.max(0.001, (performance.now() - started) / 1000);
      return (bytes.byteLength * 8) / 1_000_000 / elapsed;
    }),

  allowedVersion: () =>
    optional(async () => {
      const response = await backend.get<unknown>(PATHS.allowedVersion, { timeout: TIMEOUT_MS });
      const body = z
        .looseObject({ minimum: z.string().optional(), min_version: z.string().optional() })
        .catch({})
        .parse(response.data);
      return body.minimum ?? body.min_version ?? null;
    }),
});

export type ContractApi = ReturnType<typeof createContractApi>;
