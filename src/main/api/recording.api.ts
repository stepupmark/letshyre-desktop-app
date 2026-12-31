import type { AxiosInstance } from "axios";
import { z } from "zod";
import { httpStatus } from "./api-error";

const BASE = "/user/v1/candidate_interview/video_upload";
const CALL_TIMEOUT_MS = 20_000;
const CHUNK_TIMEOUT_MS = 60_000;
// On top of that, time for a link of only 64 kbit/s, so a slow one still finishes.
const SLOWEST_BYTES_PER_MS = 8;

// The backend has answered both { data: { upload_id } } and { upload_id }.
const startSchema = z
  .looseObject({
    upload_id: z.union([z.string(), z.number()]).optional(),
    data: z.looseObject({ upload_id: z.union([z.string(), z.number()]).optional() }).optional(),
  })
  .transform((body) => body.data?.upload_id ?? body.upload_id)
  .pipe(z.union([z.string(), z.number()]).transform(String));

export type UploadOutcome = "joined" | "failed" | "missing" | "unsure";

const statusSchema = z
  .looseObject({
    status: z.unknown().optional(),
    data: z.looseObject({ status: z.unknown().optional() }).nullish(),
  })
  .transform((body) => body.data?.status ?? body.status)
  .pipe(z.string().nullish());

export const createRecordingApi = (backend: AxiosInstance) => ({
  // `recordingId` keeps a restarted recorder's upload apart from the first one.
  start: async (interviewId: string, recordingId: string): Promise<string> => {
    const response = await backend.post<unknown>(
      `${BASE}/start/`,
      {
        interview_id: interviewId,
        file_name: `interview_${recordingId.replaceAll(/[^\w-]/g, "_")}.webm`,
        content_type: "video/webm",
      },
      { timeout: CALL_TIMEOUT_MS },
    );
    return startSchema.parse(response.data);
  },

  chunk: async (uploadId: string, index: number, bytes: Uint8Array): Promise<void> => {
    const form = new FormData();
    form.append("upload_id", uploadId);
    form.append("chunk_index", String(index));
    form.append(
      "chunk",
      new Blob([new Uint8Array(bytes)], { type: "video/webm" }),
      `chunk_${index}.webm`,
    );
    await backend.postForm(`${BASE}/chunk/`, form, {
      timeout: CHUNK_TIMEOUT_MS + Math.round(bytes.byteLength / SLOWEST_BYTES_PER_MS),
    });
  },

  complete: async (uploadId: string): Promise<void> => {
    await backend.post(`${BASE}/complete/`, { upload_id: uploadId }, { timeout: CALL_TIMEOUT_MS });
  },

  // Our copy is deleted on "joined", so a status we don't know is never read as that.
  outcome: async (uploadId: string): Promise<UploadOutcome> => {
    try {
      const response = await backend.get<unknown>(
        `${BASE}/status/${encodeURIComponent(uploadId)}/`,
        { timeout: CALL_TIMEOUT_MS },
      );
      const status = statusSchema.parse(response.data)?.toLowerCase();
      if (status === "completed") return "joined";
      return status === "failed" ? "failed" : "unsure";
    } catch (error) {
      return httpStatus(error) === 404 ? "missing" : "unsure";
    }
  },
});

export type RecordingApi = ReturnType<typeof createRecordingApi>;
