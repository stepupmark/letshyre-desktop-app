import { useQuery } from "@tanstack/react-query";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAdvance } from "@/features/setup";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { emergencyKeys } from "@/lib/emergency-keys";
import { invoke } from "@/lib/ipc-client";
import { Label } from "@/components/ui/label";
import { rulesQuery } from "../api/rules.api";
import { PageTitle } from "@/components/ui/page-title";

const STRIKES = ["window", "people", "devices", "apps"] as const;
const WARNINGS = ["faceFrame", "lighting", "cameraPause"] as const;

export function RulesScreen() {
  const { t } = useTranslation();
  const agreeId = useId();
  const rules = useQuery(rulesQuery());
  const [hasAgreed, setHasAgreed] = useState(false);
  const { advance, refusalKey, isPending } = useAdvance("locked");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <PageTitle>{t("rules.title")}</PageTitle>
        <p className="text-muted-foreground">{t("rules.intro")}</p>
      </div>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">{t("rules.strikesTitle")}</h2>
        <ul className="list-disc space-y-1 ps-5 text-sm">
          {STRIKES.map((key) => (
            <li key={key}>{t(`rules.strikes.${key}`)}</li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">{t("rules.warningsTitle")}</h2>
        <ul className="list-disc space-y-1 ps-5 text-sm">
          {WARNINGS.map((key) => (
            <li key={key}>{t(`rules.warnings.${key}`)}</li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">{t("rules.limitsTitle")}</h2>
        {rules.data ? (
          <ul className="list-disc space-y-1 ps-5 text-sm">
            <li>{t("rules.limits.strikes", { max: rules.data.strikes })}</li>
            <li>{t("rules.limits.held", { seconds: rules.data.heldSeconds })}</li>
            <li>
              {t("rules.limits.face", {
                inARow: rules.data.faceInARow,
                total: rules.data.faceTotal,
              })}
            </li>
            <li>{t("rules.limits.network", { max: rules.data.disconnects })}</li>
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            {rules.isPending ? t("rules.loading") : t("rules.limitsLater")}
          </p>
        )}
      </section>

      <div className="flex items-center gap-3">
        <input
          id={agreeId}
          type="checkbox"
          className="size-4 accent-primary"
          checked={hasAgreed}
          onChange={(event) => setHasAgreed(event.target.checked)}
        />
        <Label htmlFor={agreeId}>{t("rules.agree")}</Label>
      </div>
      <p className="text-sm text-muted-foreground">{t("rules.timerNote")}</p>
      <p className="text-sm text-muted-foreground">
        {t("interviewWindow.emergency", { keys: emergencyKeys() })}
      </p>
      <p className="text-sm text-muted-foreground">
        {t("rules.consent")}{" "}
        <button
          type="button"
          className="font-medium underline"
          onClick={() => void invoke("app.privacy").catch(() => undefined)}
        >
          {t("rules.privacyLink")}
        </button>
      </p>

      {refusalKey && <Alert>{t(refusalKey)}</Alert>}
      <div className="flex justify-end">
        <Button disabled={!hasAgreed || isPending} onClick={() => advance()}>
          {t("rules.start")}
        </Button>
      </div>
    </div>
  );
}
