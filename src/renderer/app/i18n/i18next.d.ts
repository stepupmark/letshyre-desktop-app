import type common from "./locales/en/common.json";
import type desktop from "./locales/en/desktop.json";
import type errors from "./locales/en/errors.json";
import type interview from "./locales/en/interview.json";
import type questions from "./locales/en/questions.json";

declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "desktop";
    resources: {
      common: typeof common;
      desktop: typeof desktop;
      errors: typeof errors;
      interview: typeof interview;
      questions: typeof questions;
    };
    interpolationPrefix: "{";
    interpolationSuffix: "}";
  }
}
