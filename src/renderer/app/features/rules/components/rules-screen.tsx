import { useQuery } from "@tanstack/react-query";
import { useId, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { useSessionStore } from "@/features/session";
import { SetupContinue, SetupStep, useAdvance } from "@/features/setup";
import { EmergencyNote } from "@/components/emergency-note";
import { OpeningScreen } from "@/components/opening-screen";
import { Loading } from "@/components/loading";
import { Panel } from "@/components/panel";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { invokeQuietly } from "@/lib/ipc-client";
import { rulesQuery } from "../queries/rules.queries";
import { RuleList } from "./rule-list";
import { RulesDialog } from "./rules-dialog";

const DO = ["light", "face", "camera", "window"] as const;
const DONT = ["window", "devices", "people", "apps"] as const;

export function RulesScreen() {
  const { t } = useTranslation();
  const { t: tCommon } = useTranslation("common");
  const { t: tInterview } = useTranslation("interview");
  const agreeId = useId();
  const noteId = useId();
  const rules = useQuery(rulesQuery());
  const [hasAgreed, setHasAgreed] = useState(false);
  const [isOpening, setIsOpening] = useState(false);
  const [nudges, setNudges] = useState(0);
  const { advance, refusalKey, isPending } = useAdvance("locked");
  const limits = rules.data;
  const practice = useSessionStore((state) => state.snapshot.practice);

  return (
    <SetupStep
      title={t("rules.title")}
      lead={
        limits && !practice
          ? t("rules.duration", { minutes: limits.durationMinutes })
          : t("rules.timerNote")
      }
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
                "size-5",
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
      <Panel>
        <div className="grid sm:grid-cols-2">
          <RuleList
            title={t("rules.doTitle")}
            tone="do"
            items={DO.map((key) => t(`rules.dos.${key}`))}
            className="px-7 py-6 short:py-4.5"
          />
          <RuleList
            title={t("rules.dontTitle")}
            tone="dont"
            items={DONT.map((key) => t(`rules.strikes.${key}`))}
            className="px-7 py-6 max-sm:border-t sm:border-s short:py-4.5"
          />
        </div>
        <div className="border-t px-7 py-4.5 text-sm font-medium short:py-3.5">
          {rules.isPending ? (
            <Loading label={t("rules.loading")}>
              <Skeleton className="h-5 w-80 max-w-full" />
            </Loading>
          ) : (
            <p>
              {limits ? t("rules.strikeLimit", { max: limits.strikes }) : t("rules.limitsLater")}{" "}
              {t("rules.blockedApps")}{" "}
              {!limits && (
                <Button
                  variant="link"
                  disabled={rules.isFetching}
                  className="h-auto p-0"
                  onClick={() => void rules.refetch()}
                >
                  {t("rules.retryLimits")}
                </Button>
              )}
            </p>
          )}
        </div>
      </Panel>
      <div className="mt-5 text-sm text-muted-foreground short:mt-3.5">
        <p id={noteId} className="leading-7">
          {t("rules.consent")} <EmergencyNote />
        </p>
        <div className="mt-1 flex flex-wrap gap-x-6 gap-y-1">
          <RulesDialog limits={limits} />
          <Button
            variant="link"
            className="h-auto p-0"
            onClick={() => invokeQuietly("app.privacy")}
          >
            {t("rules.privacyLink")}
          </Button>
        </div>
      </div>
      {isOpening &&
        createPortal(
          <div className="fixed inset-0 z-50 animate-in duration-(--duration-page) fade-in-0">
            <OpeningScreen
              title={tCommon("initialLoading.heading")}
              note={tInterview("preStart.preparing")}
            />
          </div>,
          document.body,
        )}
    </SetupStep>
  );
}
