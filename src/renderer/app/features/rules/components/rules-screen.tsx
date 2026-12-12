import { useQuery } from "@tanstack/react-query";
import { Clock } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { SectionTitle } from "@/components/section-title";
import { SetupStep, useAdvance } from "@/features/setup";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/motion";
import { Skeleton } from "@/components/ui/skeleton";
import { Loading } from "@/components/loading";
import { currentLocale } from "@/i18n/i18n";
import { invokeQuietly } from "@/lib/ipc-client";
import { rulesQuery } from "../queries/rules.queries";
import { EmergencyNote, Limit, RuleList, STRIKE_RULES, WARNING_RULES } from "./rule-parts";

export function RulesScreen() {
  const { t } = useTranslation();
  const agreeId = useId();
  const rules = useQuery(rulesQuery());
  const [hasAgreed, setHasAgreed] = useState(false);
  const { advance, refusalKey, isPending } = useAdvance("locked");
  const limits = rules.data;

  return (
    <SetupStep
      title={t("rules.title")}
      lead={t("rules.intro")}
      leading={
        <div className="flex items-center gap-3">
          <Checkbox
            id={agreeId}
            checked={hasAgreed}
            onCheckedChange={(checked) => setHasAgreed(checked)}
          />
          <Label htmlFor={agreeId} className="text-sm leading-snug font-medium text-foreground">
            {t("rules.agree")}
          </Label>
        </div>
      }
      actions={
        <Button disabled={!hasAgreed || isPending} onClick={() => advance()}>
          <Spinner show={isPending} />
          {t("rules.start")}
        </Button>
      }
    >
      <div className="grid items-start gap-4 md:grid-cols-2">
        <RuleList
          title={t("rules.strikesTitle")}
          tone="strike"
          items={STRIKE_RULES.map((rule) => ({ ...rule, text: t(`rules.strikes.${rule.key}`) }))}
        />
        <RuleList
          title={t("rules.warningsTitle")}
          tone="warning"
          items={WARNING_RULES.map((rule) => ({
            ...rule,
            text: t(`rules.warnings.${rule.key}`),
          }))}
        />
      </div>

      <section className="flex flex-col gap-3">
        <SectionTitle size="label">{t("rules.limitsTitle")}</SectionTitle>
        {limits ? (
          <ul className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
            <Limit value={limits.strikes}>
              {t("rules.limits.strikes", { max: limits.strikes })}
            </Limit>
            <Limit
              value={new Intl.NumberFormat(currentLocale(), {
                style: "unit",
                unit: "second",
                unitDisplay: "narrow",
              }).format(limits.heldSeconds)}
            >
              {t("rules.limits.held", { seconds: limits.heldSeconds })}
            </Limit>
            <Limit value={`${limits.faceInARow} / ${limits.faceTotal}`}>
              {t("rules.limits.face", { inARow: limits.faceInARow, total: limits.faceTotal })}
            </Limit>
            <Limit value={limits.disconnects}>
              {t("rules.limits.network", { max: limits.disconnects })}
            </Limit>
          </ul>
        ) : rules.isPending ? (
          <Loading label={t("rules.loading")} className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
            {[0, 1, 2, 3].map((tile) => (
              <Skeleton key={tile} className="h-24 rounded-lg" />
            ))}
          </Loading>
        ) : (
          <p className="text-sm text-muted-foreground">{t("rules.limitsLater")}</p>
        )}
      </section>

      <section className="flex flex-col gap-3 rounded-xl border bg-card px-5 py-4">
        <SectionTitle size="label">{t("rules.goodToKnow")}</SectionTitle>
        <p className="flex items-start gap-2 text-sm text-pretty text-muted-foreground">
          <Clock aria-hidden className="mt-0.5 size-4 shrink-0" />
          {t("rules.timerNote")}
        </p>
        <EmergencyNote />
        <p className="text-sm text-pretty text-muted-foreground">
          {t("rules.consent")}{" "}
          <button
            type="button"
            className="rounded-sm font-medium text-foreground underline underline-offset-2 outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring"
            onClick={() => invokeQuietly("app.privacy")}
          >
            {t("rules.privacyLink")}
          </button>
        </p>
      </section>

      {refusalKey && (
        <Alert variant="destructive">
          <AlertDescription>{t(refusalKey)}</AlertDescription>
        </Alert>
      )}
    </SetupStep>
  );
}
