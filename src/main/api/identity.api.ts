import type { AxiosInstance } from "axios";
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

  submitPhoto: async (jpeg: Uint8Array): Promise<boolean> => {
    const form = new FormData();
    form.append(
      "live_photo",
      new Blob([new Uint8Array(jpeg)], { type: "image/jpeg" }),
      "photo.jpg",
    );
    const response = await backend.postForm<unknown>(PHOTO_PATH, form, {
      timeout: UPLOAD_TIMEOUT_MS,
    });
    return photoBodySchema.parse(response.data);
  },
});

export type IdentityApi = ReturnType<typeof createIdentityApi>;
