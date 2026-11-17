interface ImportMetaEnv {
  readonly MAIN_VITE_API_BASE_URL?: string;
  readonly MAIN_VITE_AI_DETECTION_URL?: string;
  readonly MAIN_VITE_SUPPORT_URL?: string;
  readonly MAIN_VITE_PRIVACY_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
