import { useTranslation } from "react-i18next";
import type { InterviewView } from "@shared/interview/interview-machine";
import { DisplayMenu } from "@/features/display";
import type { ClockProps } from "../hooks/use-time-left";
import { Countdown } from "./countdown";
import type { Health } from "./interview-health";

type InterviewHeaderProps = { view: InterviewView; clock: ClockProps; health: Health };

export function InterviewHeader({ view, clock, health }: InterviewHeaderProps) {
  const { t } = useTranslation();

  return (
    <header className="z-20 border-b bg-card lg:sticky lg:top-0">
      <div className="mx-auto flex min-h-16 max-w-workspace items-center gap-x-5 px-4 py-3 sm:px-6">
        <span className="hidden text-lg font-bold tracking-tight sm:block">LetsHyre</span>
        <span aria-hidden className="hidden h-5 w-0.5 rounded-full bg-foreground sm:block" />
        <h1 className="flex min-w-0 flex-1 items-center gap-3 text-sm text-muted-foreground">
          <span className="truncate">{t("interviewWindow.title")}</span>
          {view.practice && (
            <span className="shrink-0 rounded-md bg-brand-muted px-2 py-0.5 text-xs font-medium text-brand-text">
              {t("practice.badge")}
            </span>
          )}
        </h1>
        <div className="flex shrink-0 items-center gap-3">
          {!view.practice && health.recording && (
            <span className="hidden items-center gap-2 rounded-md border border-brand-muted bg-brand-muted/50 px-3 py-1.5 text-xs font-medium text-brand-text md:inline-flex">
              <span aria-hidden className="size-2 rounded-full bg-destructive" />
              {t("interviewWindow.recording")}
              <span aria-hidden>·</span>
              {t("interviewWindow.recordingWhat")}
            </span>
          )}
          <Countdown {...clock} />
          <DisplayMenu />
        </div>
      </div>
    </header>
  );
}
