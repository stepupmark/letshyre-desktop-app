import { mutationOptions } from "@tanstack/react-query";
import type { LanguageCode } from "@shared/i18n/languages";
import { changeLanguage } from "@/i18n/i18n";
import { advanceTo, leaveSetup, setLanguage, stepBack } from "../services/setup.service";
import { setupKeys } from "../queries/setup.queries";

export const advanceMutation = () =>
  mutationOptions({ mutationKey: setupKeys.advance(), mutationFn: advanceTo });

export const leaveMutation = () =>
  mutationOptions({ mutationKey: setupKeys.leave(), mutationFn: leaveSetup });

export const backMutation = () =>
  mutationOptions({ mutationKey: setupKeys.back(), mutationFn: stepBack });

export const languageMutation = () =>
  mutationOptions({
    mutationKey: setupKeys.language(),
    mutationFn: async (code: LanguageCode) => {
      await setLanguage(code);
      await changeLanguage(code);
    },
  });
