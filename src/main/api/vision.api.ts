import type { AxiosInstance } from "axios";
import { classifyVerification, type FaceVerdict } from "@shared/vision/face-policy";

const BASE = "/continuous-verify/verification";
// A hung check would hold up the ones behind it; the next one is due in seconds anyway.
const VERIFY_TIMEOUT_MS = 5000;

const jpegForm = (sessionId: string, jpeg: Uint8Array): FormData => {
  const form = new FormData();
  form.append("session_id", sessionId);
  form.append("image", new Blob([new Uint8Array(jpeg)], { type: "image/jpeg" }), "frame.jpg");
  return form;
};

// The AI service takes no bearer token; it is told the interview session instead.
export const createVisionApi = (http: AxiosInstance) => ({
  registerFace: async (sessionId: string, jpeg: Uint8Array): Promise<void> => {
    await http.postForm(`${BASE}/register-face`, jpegForm(sessionId, jpeg));
  },

  verify: async (sessionId: string, jpeg: Uint8Array): Promise<FaceVerdict> => {
    try {
      const response = await http.postForm<unknown>(
        `${BASE}/continuous-verify`,
        jpegForm(sessionId, jpeg),
        { timeout: VERIFY_TIMEOUT_MS },
      );
      return classifyVerification(response.data);
    } catch (error) {
      return { kind: "unavailable", reason: error instanceof Error ? error.message : "failed" };
    }
  },
});

export type VisionApi = ReturnType<typeof createVisionApi>;
