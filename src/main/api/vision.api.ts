import type { AxiosInstance } from "axios";
import { readDetection, type DetectFinding } from "@shared/vision/detect-rules";
import { classifyVerification, type FaceVerdict } from "@shared/vision/face-policy";

const BASE = "/continuous-verify/verification";
// A hung check would hold up the ones behind it; the next one is due in seconds anyway.
const VERIFY_TIMEOUT_MS = 5000;
const DETECT_TIMEOUT_MS = 4000;

const jpegForm = (sessionId: string, jpeg: Uint8Array): FormData => {
  const form = new FormData();
  form.append("session_id", sessionId);
  form.append("image", new Blob([new Uint8Array(jpeg)], { type: "image/jpeg" }), "frame.jpg");
  return form;
};

// The AI service is told the interview session, and the signed token from the start reply
// once the server sends one.
export const createVisionApi = (http: AxiosInstance) => {
  let token: string | null = null;
  http.interceptors.request.use((config) => {
    if (token) config.headers.set("X-Vision-Token", token);
    return config;
  });
  return {
    setToken: (next: string | null): void => {
      token = next;
    },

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

    // Null when the detector could not answer.
    detect: async (jpeg: Uint8Array): Promise<DetectFinding[] | null> => {
      try {
        const response = await http.post<unknown>(
          "/api/v1/detect",
          { frame: Buffer.from(jpeg).toString("base64") },
          { timeout: DETECT_TIMEOUT_MS },
        );
        return readDetection(response.data);
      } catch {
        return null;
      }
    },
  };
};

export type VisionApi = ReturnType<typeof createVisionApi>;
