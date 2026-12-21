import { useQuery } from "@tanstack/react-query";
import { Clock } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { RoleSummary } from "@/features/role-selection";
import { SetupContinue, SetupStep, useAdvance } from "@/features/setup";
import { EmergencyNote } from "@/components/emergency-note";
import { Loading } from "@/components/loading";
import { StrikeCount } from "@/components/strike-count";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { invokeQuietly } from "@/lib/ipc-client";
import { rulesQuery } from "../queries/rules.queries";
import { DO_RULES, RuleCard, STRIKE_RULES } from "./rule-parts";
import { RulesDialog } from "./rules-dialog";

export function RulesScreen() {
  const { t } = useTranslation();
  const agreeId = useId();
  const noteId = useId();
  const rules = useQuery(rulesQuery());
  const [hasAgreed, setHasAgreed] = useState(false);
  const [nudged, setNudged] = useState(false);
  const { advance, refusalKey, isPending } = useAdvance("locked");
  const limits = rules.data;

  return (
    <SetupStep
      title={t("rules.title")}
      lead={t("rules.intro")}
      aside={<RoleSummary />}
      busy={isPending}
      error={refusalKey && t(refusalKey)}
      leading={
        <div className="flex items-start gap-3">
          <Checkbox
            id={agreeId}
            className="mt-0.5"
            aria-describedby={noteId}
            checked={hasAgreed}
            onCheckedChange={(checked) => {
              setHasAgreed(checked);
              setNudged(false);
            }}
          />
          <div className="flex flex-col gap-0.5">
            <Label htmlFor={agreeId} className="text-sm leading-snug font-medium text-foreground">
              {t("rules.agree")}
            </Label>
            <p id={noteId} className="text-sm text-pretty text-muted-foreground">
              {nudged ? (
                <span role="status" className="font-medium text-foreground">
                  {t("rules.tickFirst")}
                </span>
              ) : (
                t("rules.lockNote")
              )}
            </p>
          </div>
        </div>
      }
      actions={
        // Stays focusable while unticked, so a press says why nothing happened.
        <SetupContinue
          pending={isPending}
          aria-disabled={!hasAgreed || undefined}
          className="aria-disabled:opacity-50"
          onClick={() => (hasAgreed ? advance() : setNudged(true))}
        >
          {t("rules.start")}
        </SetupContinue>
      }
    >
      <div className="grid gap-4 md:grid-cols-2">
        <RuleCard
          title={t("rules.doTitle")}
          tone="do"
          items={DO_RULES.map((rule) => ({ ...rule, text: t(`rules.dos.${rule.key}`) }))}
        />
        <RuleCard
          title={t("rules.dontTitle")}
          tone="dont"
          items={STRIKE_RULES.map((rule) => ({ ...rule, text: t(`rules.strikes.${rule.key}`) }))}
        />
      </div>

      <section className="flex flex-col gap-3 rounded-xl border bg-card px-5 py-4">
        {limits ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-pretty">
            <span className="rounded-md border bg-background px-2 py-1">
              <StrikeCount count={0} max={limits.strikes} />
            </span>
            <span>{t("rules.limits.strikes", { max: limits.strikes })}</span>
          </div>
        ) : rules.isPending ? (
          <Loading label={t("rules.loading")} className="gap-2">
            <Skeleton className="h-5 w-3/4" />
          </Loading>
        ) : (
          <p className="text-sm text-muted-foreground">{t("rules.limitsLater")}</p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t pt-3">
          <p className="flex items-center gap-2 text-sm text-pretty text-muted-foreground">
            <Clock aria-hidden className="size-4 shrink-0" />
            {t("rules.timerNote")}
          </p>
          <RulesDialog limits={limits} />
        </div>
      </section>

      <div className="flex flex-col gap-2">
        <EmergencyNote />
        <p className="text-sm text-pretty text-muted-foreground">
          {t("rules.consent")}{" "}
          <button
            type="button"
            className="rounded-sm font-medium text-primary underline-offset-2 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
            onClick={() => invokeQuietly("app.privacy")}
          >
            {t("rules.privacyLink")}
          </button>
        </p>
      </div>
    </SetupStep>
  );
}
