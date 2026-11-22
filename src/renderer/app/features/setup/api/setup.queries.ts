import { mutationOptions } from "@tanstack/react-query";
import type { LanguageCode } from "@shared/i18n/languages";
import { changeLanguage } from "@/i18n/i18n";
import { advanceTo, leaveSetup, setLanguage } from "./setup.api";

export const setupKeys = {
  all: ["setup"] as const,
  advance: () => [...setupKeys.all, "advance"] as const,
  leave: () => [...setupKeys.all, "leave"] as const,
  language: () => [...setupKeys.all, "language"] as const,
};

export const advanceMutation = () =>
  mutationOptions({ mutationKey: setupKeys.advance(), mutationFn: advanceTo });

export const leaveMutation = () =>
  mutationOptions({ mutationKey: setupKeys.leave(), mutationFn: leaveSetup });

export const languageMutation = () =>
  mutationOptions({
    mutationKey: setupKeys.language(),
    mutationFn: async (code: LanguageCode) => {
      await setLanguage(code);
      await changeLanguage(code);
    },
  });
