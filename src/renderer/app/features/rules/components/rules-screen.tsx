import { useQuery } from "@tanstack/react-query";
import { useId, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { useSessionStore } from "@/features/session";
import { SetupContinue, SetupStep, useAdvance } from "@/features/setup";
import { OpeningScreen } from "@/components/opening-screen";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/cn";
import { rulesQuery } from "../queries/rules.queries";
import { RulesDialog } from "./rules-dialog";
import { RulesTable } from "./rules-table";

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
      aside={<RulesDialog limits={limits} />}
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
      <RulesTable
        limits={limits}
        loading={rules.isFetching}
        practice={practice}
        recordedId={noteId}
        onRetry={() => void rules.refetch()}
      />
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
