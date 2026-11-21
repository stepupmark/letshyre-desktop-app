import { useMutation } from "@tanstack/react-query";
import i18next from "i18next";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { LANGUAGES, type LanguageCode } from "@shared/i18n/languages";
import { changeLanguage } from "@/i18n/i18n";
import { cn } from "@/lib/cn";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { setLanguage } from "../api/setup.api";
import { useAdvance } from "../hooks/useAdvance";
import { PageTitle } from "@/components/ui/page-title";

// Each language is listed in its own script, so a candidate can find theirs.
const nativeName = (code: LanguageCode): string =>
  new Intl.DisplayNames([code], { type: "language" }).of(code) ?? code;

export function LanguageScreen() {
  const { t } = useTranslation();
  const [selected, setSelected] = useState(i18next.language);
  const { advance, refusalKey, isPending } = useAdvance("security");
  const choose = useMutation({
    mutationKey: ["setup", "language"],
    mutationFn: async (code: LanguageCode) => {
      await setLanguage(code);
      await changeLanguage(code);
    },
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <PageTitle>
          {t("languageSelection.titleMain")} {t("languageSelection.titleAccent")}
        </PageTitle>
        <p className="text-muted-foreground">{t("languageSelection.sub")}</p>
      </div>
      <div role="radiogroup" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {LANGUAGES.map(({ code }) => (
          <button
            key={code}
            type="button"
            role="radio"
            aria-checked={selected === code}
            lang={code}
            disabled={choose.isPending}
            onClick={() => {
              setSelected(code);
              choose.mutate(code);
            }}
            className={cn(
              "rounded-lg border bg-card px-4 py-3 text-start text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring",
              selected === code && "border-primary bg-accent text-accent-foreground",
            )}
          >
            {nativeName(code)}
          </button>
        ))}
      </div>
      {refusalKey && <Alert>{t(refusalKey)}</Alert>}
      <div className="flex justify-end">
        <Button disabled={isPending || choose.isPending} onClick={() => advance()}>
          {t("languageSelection.continue")}
        </Button>
      </div>
    </div>
  );
}
