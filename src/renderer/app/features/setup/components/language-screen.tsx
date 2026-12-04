import { useMutation } from "@tanstack/react-query";
import i18next from "i18next";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { LANGUAGES, type LanguageCode } from "@shared/i18n/languages";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { RadioCard } from "@/components/radio-card";
import { RadioGroup } from "@/components/ui/radio-group";
import { languageMutation } from "../mutations/setup.mutations";
import { useAdvance } from "../hooks/use-advance";
import { SetupStep } from "./setup-step";

// Each language is listed in its own script, so a candidate can find theirs.
const nativeName = (code: LanguageCode): string =>
  new Intl.DisplayNames([code], { type: "language" }).of(code) ?? code;

export function LanguageScreen() {
  const { t } = useTranslation();
  const [selected, setSelected] = useState(i18next.language);
  const { advance, refusalKey, isPending } = useAdvance("security");
  const choose = useMutation(languageMutation());

  return (
    <SetupStep
      title={t("languageSelection.titleMain") + " " + t("languageSelection.titleAccent")}
      lead={t("languageSelection.sub")}
      actions={
        <Button disabled={isPending || choose.isPending} onClick={() => advance()}>
          {t("languageSelection.continue")}
        </Button>
      }
    >
      <RadioGroup
        aria-label={t("languageSelection.titleMain") + " " + t("languageSelection.titleAccent")}
        value={selected}
        onValueChange={(code) => {
          const language = LANGUAGES.find((each) => each.code === code);
          if (!language) return;
          setSelected(language.code);
          choose.mutate(language.code);
        }}
        className="max-w-2xl grid-cols-2 gap-3 sm:grid-cols-3"
      >
        {LANGUAGES.map(({ code }) => (
          <RadioCard key={code} value={code} lang={code} disabled={choose.isPending}>
            {nativeName(code)}
          </RadioCard>
        ))}
      </RadioGroup>
      {refusalKey && (
        <Alert variant="destructive">
          <AlertDescription>{t(refusalKey)}</AlertDescription>
        </Alert>
      )}
    </SetupStep>
  );
}
