import type desktop from "./locales/en/desktop.json";
import type errors from "./locales/en/errors.json";

declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "desktop";
    resources: { desktop: typeof desktop; errors: typeof errors };
    interpolationPrefix: "{";
    interpolationSuffix: "}";
  }
}
