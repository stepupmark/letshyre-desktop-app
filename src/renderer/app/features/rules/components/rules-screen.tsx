import { useQuery } from "@tanstack/react-query";
import { Clock } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { SectionTitle } from "@/components/section-title";
import { StrikeCount } from "@/components/strike-count";
import { SetupContinue, SetupStep, useAdvance } from "@/features/setup";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Loading } from "@/components/loading";
import { invokeQuietly } from "@/lib/ipc-client";
import { rulesQuery } from "../queries/rules.queries";
import { EmergencyNote, RuleList, STRIKE_RULES, WARNING_RULES } from "./rule-parts";

export function RulesScreen() {
  const { t } = useTranslation();
  const agreeId = useId();
  const noteId = useId();
  const alsoId = useId();
  const rules = useQuery(rulesQuery());
  const [hasAgreed, setHasAgreed] = useState(false);
  const { advance, refusalKey, isPending } = useAdvance("locked");
  const limits = rules.data;

  return (
    <SetupStep
      title={t("rules.title")}
      lead={t("rules.intro")}
      error={refusalKey && t(refusalKey)}
      leading={
        <div className="flex items-start gap-3">
          <Checkbox
            id={agreeId}
            className="mt-0.5"
            aria-describedby={noteId}
            checked={hasAgreed}
            onCheckedChange={(checked) => setHasAgreed(checked)}
          />
          <div className="flex flex-col gap-0.5">
            <Label htmlFor={agreeId} className="text-sm leading-snug font-medium text-foreground">
              {t("rules.agree")}
            </Label>
            <p id={noteId} className="text-sm text-pretty text-muted-foreground">
              {t("rules.lockNote")}
            </p>
          </div>
        </div>
      }
      actions={
        <SetupContinue pending={isPending} disabled={!hasAgreed} onClick={() => advance()}>
          {t("rules.start")}
        </SetupContinue>
      }
    >
      <div className="grid gap-4 md:grid-cols-2">
        <RuleList
          title={t("rules.strikesTitle")}
          tone="strike"
          items={STRIKE_RULES.map((rule) => ({ ...rule, text: t(`rules.strikes.${rule.key}`) }))}
        >
          {limits ? (
            <>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>{t("rules.counterPreview")}</span>
                <span className="rounded-md border bg-background px-2 py-1">
                  <StrikeCount count={0} max={limits.strikes} />
                </span>
              </div>
              <p>{t("rules.limits.strikes", { max: limits.strikes })}</p>
              <p>{t("rules.limits.held", { seconds: limits.heldSeconds })}</p>
            </>
          ) : rules.isPending ? (
            <Loading label={t("rules.loading")} className="gap-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-2/3" />
            </Loading>
          ) : (
            <p>{t("rules.limitsLater")}</p>
          )}
        </RuleList>
        <RuleList
          title={t("rules.warningsTitle")}
          tone="warning"
          items={WARNING_RULES.map((rule) => ({
            ...rule,
            text: t(`rules.warnings.${rule.key}`),
          }))}
        />
      </div>

      {limits && (
        <section
          aria-labelledby={alsoId}
          className="flex flex-col gap-2 rounded-xl border bg-card px-5 py-4"
        >
          <SectionTitle id={alsoId} size="label">
            {t("rules.alsoEndsTitle")}
          </SectionTitle>
          <ul className="grid gap-2 text-sm text-pretty text-muted-foreground md:grid-cols-2 md:gap-6">
            <li>
              {t("rules.limits.face", { inARow: limits.faceInARow, total: limits.faceTotal })}
            </li>
            <li>{t("rules.limits.network", { max: limits.disconnects })}</li>
          </ul>
        </section>
      )}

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
    </SetupStep>
  );
}
