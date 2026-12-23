import { useQuery } from "@tanstack/react-query";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { RoleSummary } from "@/features/role-selection";
import { SetupContinue, SetupStep, useAdvance } from "@/features/setup";
import { EmergencyNote } from "@/components/emergency-note";
import { Loading } from "@/components/loading";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { invokeQuietly } from "@/lib/ipc-client";
import { rulesQuery } from "../queries/rules.queries";
import { DO_RULES, RuleList, STRIKE_RULES } from "./rule-parts";
import { RulesDialog } from "./rules-dialog";
import { RulesStage } from "./rules-stage";
import { SetupDoor } from "./setup-door";

export function RulesScreen() {
  const { t } = useTranslation();
  const agreeId = useId();
  const noteId = useId();
  const rules = useQuery(rulesQuery());
  const [hasAgreed, setHasAgreed] = useState(false);
  const [isOpening, setIsOpening] = useState(false);
  const [nudges, setNudges] = useState(0);
  const { advance, refusalKey, isPending } = useAdvance("locked");
  const limits = rules.data;

  return (
    <SetupStep
      title={t("rules.title")}
      lead={t("rules.timerNote")}
      stage={<RulesStage />}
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
            <Label htmlFor={agreeId} className="leading-snug">
              {t("rules.agree")}
            </Label>
          </div>
          {nudges > 0 && !hasAgreed && (
            <p role="status" className="mt-1 text-sm font-medium text-destructive">
              {t("rules.tickFirst")}
            </p>
          )}
        </div>
      }
      actions={
        // Stays focusable while unticked, so a press says why nothing happened.
        <SetupContinue
          pending={isPending}
          aria-disabled={!hasAgreed || undefined}
          className="transition-opacity aria-disabled:opacity-60"
          onClick={() =>
            hasAgreed
              ? advance(undefined, () => setIsOpening(true))
              : setNudges((count) => count + 1)
          }
        >
          {t("rules.start")}
        </SetupContinue>
      }
    >
      <div className="flex flex-col gap-5 short:gap-4">
        <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
          <RuleList
            title={t("rules.doTitle")}
            tone="do"
            items={DO_RULES.map((rule) => ({ ...rule, text: t(`rules.dos.${rule.key}`) }))}
          />
          <RuleList
            title={t("rules.dontTitle")}
            tone="strike"
            items={STRIKE_RULES.map((rule) => ({ ...rule, text: t(`rules.strikes.${rule.key}`) }))}
          />
        </div>

        <div className="flex flex-col gap-2 border-t pt-4">
          {limits ? (
            <p className="font-medium">{t("rules.limits.strikes", { max: limits.strikes })}</p>
          ) : rules.isPending ? (
            <Loading label={t("rules.loading")}>
              <Skeleton className="h-6 w-64" />
            </Loading>
          ) : (
            <p>
              {t("rules.limitsLater")}{" "}
              <Button
                variant="link"
                disabled={rules.isFetching}
                className="h-auto p-0 text-base"
                onClick={() => void rules.refetch()}
              >
                {t("rules.retryLimits")}
              </Button>
            </p>
          )}
          <p>{t("rules.consent")}</p>
          <p id={noteId}>{t("rules.lockNote")}</p>
          <EmergencyNote />
          <div className="flex flex-wrap gap-x-6 gap-y-1">
            <RulesDialog limits={limits} />
            <Button
              variant="link"
              className="h-auto p-0 text-base"
              onClick={() => invokeQuietly("app.privacy")}
            >
              {t("rules.privacyLink")}
            </Button>
          </div>
        </div>
      </div>
      {isOpening && <SetupDoor />}
    </SetupStep>
  );
}
