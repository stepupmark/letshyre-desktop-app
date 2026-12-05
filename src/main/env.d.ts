interface ImportMetaEnv {
  readonly MODE: string;
  readonly MAIN_VITE_API_BASE_URL?: string;
  readonly MAIN_VITE_AI_DETECTION_URL?: string;
  readonly MAIN_VITE_SUPPORT_URL?: string;
  readonly MAIN_VITE_PRIVACY_URL?: string;
  readonly MAIN_VITE_MEDIA_ORIGINS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
