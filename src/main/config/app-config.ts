import { app } from "electron";
import { z } from "zod";

// Baked in at build time. v1 read a .env next to the executable, which let
// anyone with file access point the app at their own server.
const httpUrl = z.url({ protocol: /^https?$/ }).transform((url) => url.replace(/\/+$/, ""));

const configSchema = z.strictObject({
  apiBaseUrl: httpUrl,
  // The face verification and detection service, on its own origin.
  aiDetectionUrl: httpUrl,
  supportUrl: z.url({ protocol: /^https$/ }).optional(),
  privacyUrl: z.url({ protocol: /^https$/ }).optional(),
  mediaOrigins: z
    .array(z.url({ protocol: /^https$/ }))
    .transform((urls) => urls.map((url) => new URL(url).origin)),
});

export type AppConfig = z.infer<typeof configSchema>;

let config: AppConfig | undefined;

export const loadConfig = (): AppConfig => {
  const parsed = configSchema.parse({
    apiBaseUrl: import.meta.env.MAIN_VITE_API_BASE_URL,
    aiDetectionUrl: import.meta.env.MAIN_VITE_AI_DETECTION_URL,
    supportUrl: import.meta.env.MAIN_VITE_SUPPORT_URL || undefined,
    privacyUrl: import.meta.env.MAIN_VITE_PRIVACY_URL || undefined,
    mediaOrigins: (import.meta.env.MAIN_VITE_MEDIA_ORIGINS ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean),
  });
  if (
    app.isPackaged &&
    ![parsed.apiBaseUrl, parsed.aiDetectionUrl].every((url) => url.startsWith("https://"))
  ) {
    throw new Error("A packaged build must use https services.");
  }
  config = parsed;
  return parsed;
};

export const getConfig = (): AppConfig => {
  if (!config) throw new Error("Config read before loadConfig()");
  return config;
};
