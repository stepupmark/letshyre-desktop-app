import { useTranslation } from "react-i18next";
import type { InterviewView } from "@shared/interview/interview-machine";
import { DisplayMenu } from "@/features/display";
import type { ClockProps } from "../hooks/use-time-left";
import { Countdown } from "./countdown";
import type { Health } from "./interview-health";
import { QuestionProgress } from "./question-progress";

type InterviewHeaderProps = { view: InterviewView; clock: ClockProps; health: Health };

export function InterviewHeader({ view, clock, health }: InterviewHeaderProps) {
  const { t } = useTranslation();

  return (
    <header className="z-20 border-b bg-card lg:sticky lg:top-0">
      <div className="mx-auto flex min-h-16 max-w-workspace items-center gap-x-6 px-4 py-3 sm:px-6">
        <span className="hidden text-sm font-semibold lg:block">LetsHyre</span>
        <span aria-hidden className="hidden h-5 w-px bg-border lg:block" />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <h1 className="flex items-baseline gap-2 text-sm">
            <span className="font-semibold">
              {view.totalQuestions === null
                ? t("interviewWindow.question", { number: view.questionNumber })
                : t("interviewWindow.questionOf", {
                    number: view.questionNumber,
                    total: view.totalQuestions,
                  })}
            </span>
            {view.practice && (
              <>
                <span aria-hidden className="text-muted-foreground">
                  ·
                </span>
                <span className="font-medium text-primary">{t("practice.badge")}</span>
              </>
            )}
          </h1>
          {view.totalQuestions !== null && (
            <div className="max-w-md">
              <QuestionProgress number={view.questionNumber} total={view.totalQuestions} />
            </div>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {!view.practice && health.recording && (
            <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
              <span aria-hidden className="size-2 rounded-full bg-destructive" />
              {t("interviewWindow.recording")}
            </span>
          )}
          <span aria-hidden className="h-6 w-px bg-border" />
          <Countdown {...clock} />
          <DisplayMenu />
        </div>
      </div>
    </header>
  );
}
