import { useTranslation } from "react-i18next";
import type { InterviewView } from "@shared/interview/interview-machine";
import { StrikeCount } from "@/components/strike-count";
import type { ClockProps } from "../hooks/use-time-left";
import { Countdown } from "./countdown";
import type { Health } from "./interview-health";

type InterviewHeaderProps = { view: InterviewView; clock: ClockProps; health: Health };

export function InterviewHeader({ view, clock, health }: InterviewHeaderProps) {
  const { t } = useTranslation();

  return (
    <header className="sticky top-0 z-20 border-b bg-card cramped:static">
      <div className="mx-auto flex min-h-16 max-w-(--breakpoint-3xl) flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
        <h1 className="sr-only">{t("interviewWindow.title")}</h1>
        <img src="/logo.png" alt="LetsHyre" className="h-6 w-auto" />
        {view.practice && (
          <span className="rounded-md bg-brand-muted px-2 py-0.5 text-sm font-medium text-brand-text">
            {t("practice.badge")}
          </span>
        )}
        <div className="ms-auto flex flex-wrap items-center justify-end gap-2 sm:gap-3">
          {!view.practice && health.recording && (
            <span className="hidden items-center gap-2 rounded-md border border-brand-muted bg-brand-muted/50 px-3 py-1.5 text-sm font-medium text-brand-text md:inline-flex">
              <span aria-hidden className="size-2 rounded-full bg-destructive" />
              {t("interviewWindow.recording")}
              <span aria-hidden>·</span>
              {t("interviewWindow.recordingWhat")}
            </span>
          )}
          <StrikeCount count={view.strikes} max={view.maxStrikes} chip />
          <Countdown {...clock} />
        </div>
      </div>
    </header>
  );
}
