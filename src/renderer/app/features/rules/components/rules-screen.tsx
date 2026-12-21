import { useQuery } from "@tanstack/react-query";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { RoleSummary } from "@/features/role-selection";
import { SetupContinue, SetupStep, useAdvance } from "@/features/setup";
import { EmergencyNote } from "@/components/emergency-note";
import { useFirstTime } from "@/components/motion";
import { Loading } from "@/components/loading";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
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
  const [nudges, setNudges] = useState(0);
  const { advance, refusalKey, isPending } = useAdvance("locked");
  const limits = rules.data;
  const play = useFirstTime("rules-cards");

  return (
    <SetupStep
      title={t("rules.title")}
      lead={t("rules.intro")}
      aside={<RoleSummary />}
      busy={isPending}
      error={refusalKey && t(refusalKey)}
      leading={
        <div className="flex flex-col">
          <div
            key={nudges}
            className={cn(
              "flex items-center gap-2.5 py-0.5",
              nudges > 0 && "motion-safe:animate-nudge",
            )}
          >
            <Checkbox
              id={agreeId}
              aria-describedby={noteId}
              checked={hasAgreed}
              className={cn(
                nudges > 0 && !hasAgreed && "border-destructive ring-3 ring-destructive/15",
              )}
              onCheckedChange={(checked) => {
                setHasAgreed(checked);
                setNudges(0);
              }}
            />
            <Label htmlFor={agreeId}>{t("rules.agree")}</Label>
          </div>
          <p id={noteId} className="mt-0.5 min-h-4 text-xs text-pretty text-muted-foreground">
            {nudges > 0 && !hasAgreed ? (
              <span role="status" className="font-medium text-destructive">
                {t("rules.tickFirst")}
              </span>
            ) : (
              t("rules.lockNote")
            )}
          </p>
        </div>
      }
      actions={
        // Stays focusable while unticked, so a press says why nothing happened.
        <SetupContinue
          pending={isPending}
          aria-disabled={!hasAgreed || undefined}
          className="transition-opacity aria-disabled:opacity-60"
          onClick={() => (hasAgreed ? advance() : setNudges((count) => count + 1))}
        >
          {t("rules.start")}
        </SetupContinue>
      }
    >
      <div
        className={cn(
          "mb-5 grid gap-4 md:grid-cols-2 short:mb-3 short:gap-3",
          play && "animate-item-reveal",
        )}
      >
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

      <section
        style={play ? { animationDelay: "60ms" } : undefined}
        className={cn(
          "flex flex-col gap-3 rounded-lg border bg-subtle px-4 py-3 text-xs text-pretty text-muted-foreground short:gap-2 short:py-2.5",
          play && "animate-item-reveal",
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <div className="flex min-w-0 flex-1 basis-80 flex-col gap-1">
            {limits ? (
              <span>{t("rules.limits.strikes", { max: limits.strikes })}</span>
            ) : rules.isPending ? (
              <Loading label={t("rules.loading")}>
                <Skeleton className="h-4 w-64" />
              </Loading>
            ) : (
              <span>
                {t("rules.limitsLater")}{" "}
                <button
                  type="button"
                  disabled={rules.isFetching}
                  className="rounded-sm font-medium text-primary underline-offset-2 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring disabled:opacity-60"
                  onClick={() => void rules.refetch()}
                >
                  {t("rules.retryLimits")}
                </button>
              </span>
            )}
            <span>{t("rules.timerNote")}</span>
          </div>
          <RulesDialog limits={limits} />
        </div>
        <div className="flex flex-col gap-1 border-t pt-3 [&_p]:text-xs">
          <EmergencyNote />
          <p>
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
      </section>
    </SetupStep>
  );
}
