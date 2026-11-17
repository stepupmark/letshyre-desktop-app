import { isAxiosError, type AxiosInstance } from "axios";
import type { PhotoReason } from "@shared/setup/setup.schema";
import { z } from "zod";

const VOICE_PATH = "/user/v1/candidate/interview/voice_sample/";
const PHOTO_PATH = "/user/v1/candidate/interview/face_verification/";
const UPLOAD_TIMEOUT_MS = 30_000;

const AUDIO_EXTENSIONS: Record<string, string> = { mp4: "mp4", ogg: "ogg", wav: "wav" };

const audioExtension = (mimeType: string): string =>
  Object.entries(AUDIO_EXTENSIONS).find(([key]) => mimeType.includes(key))?.[1] ?? "webm";

// The backend has answered both { data: { match } } and { match }.
export const photoBodySchema = z
  .looseObject({
    match: z.unknown().optional(),
    data: z.looseObject({ match: z.unknown().optional() }).optional(),
  })
  .transform((body) => (body.data?.match ?? body.match) === true);

// The backend's wording varies, so its reason is read by keyword.
export const photoReasonOf = (body: unknown): PhotoReason | null => {
  const record = typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
  const nested =
    typeof record["data"] === "object" && record["data"] !== null ? record["data"] : {};
  const text = [record, nested]
    .flatMap((part) =>
      ["reason", "error_code", "code", "message", "error", "detail"].map(
        (key) => (part as Record<string, unknown>)[key],
      ),
    )
    .filter((value): value is string => typeof value === "string")
    .join(" ")
    .toLowerCase();
  if (/profile.?(photo|image|picture)|no.?reference/.test(text)) return "noProfilePhoto";
  if (/multiple.?faces|more than one face/.test(text)) return "multipleFaces";
  if (/no.?face|face not (found|detected)/.test(text)) return "noFace";
  if (/quality|blur|dark|lighting/.test(text)) return "poorQuality";
  return null;
};

export type PhotoCheck = { match: boolean; reason: PhotoReason | null };

type VoiceUpload = { audio: Uint8Array; mimeType: string; statement: string; locale: string };

export const createIdentityApi = (backend: AxiosInstance) => ({
  submitVoice: async ({ audio, mimeType, statement, locale }: VoiceUpload): Promise<void> => {
    const form = new FormData();
    form.append(
      "voice_sample",
      new Blob([new Uint8Array(audio)], { type: mimeType }),
      `voice_sample.${audioExtension(mimeType)}`,
    );
    // The backend picks its speech model from these, so they describe what was spoken.
    form.append("locale", locale);
    if (statement) form.append("statement_text", statement);
    await backend.postForm(VOICE_PATH, form, { timeout: UPLOAD_TIMEOUT_MS });
  },

  // A refusal that names a reason is an answer, not an error.
  submitPhoto: async (jpeg: Uint8Array): Promise<PhotoCheck> => {
    const form = new FormData();
    form.append(
      "live_photo",
      new Blob([new Uint8Array(jpeg)], { type: "image/jpeg" }),
      "photo.jpg",
    );
    try {
      const response = await backend.postForm<unknown>(PHOTO_PATH, form, {
        timeout: UPLOAD_TIMEOUT_MS,
      });
      const match = photoBodySchema.parse(response.data);
      return { match, reason: match ? null : photoReasonOf(response.data) };
    } catch (error) {
      const status = isAxiosError(error) ? error.response?.status : undefined;
      const reason =
        status && status >= 400 && status < 500 && status !== 401 && status !== 429
          ? photoReasonOf(isAxiosError(error) ? error.response?.data : null)
          : null;
      if (reason) return { match: false, reason };
      throw error;
    }
  },
});

export type IdentityApi = ReturnType<typeof createIdentityApi>;
