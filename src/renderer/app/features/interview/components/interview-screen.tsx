import { ShieldAlert, ShieldCheck } from "lucide-react";
import type { Ref } from "react";
import { useTranslation } from "react-i18next";
import type { InterviewView } from "@shared/interview/interview-machine";
import { useCameraVision } from "@/features/vision";
import { Fill, Swap } from "@/components/ui/motion";
import { cn } from "@/lib/cn";
import { useInterviewView } from "../hooks/use-interview-view";
import { CameraHint } from "./camera-hint";
import { Countdown, TimeAnnouncer, TimeWarning, type CountdownProps } from "./countdown";
import { ExitDialog } from "./exit-dialog";
import { InterviewError } from "./interview-error";
import { PreStartScreen } from "./pre-start-screen";
import { QuestionPanel } from "./question-panel";
import { RestoredNotice } from "./restored-notice";
import { ScoreScreen } from "./score-screen";
import { StatusLine, useInterviewHealth } from "./status-line";
import { SubmittingScreen } from "./submitting-screen";
import { ViolationWarning } from "./violation-warning";

// Past this many questions a segment would be a sliver, so the bar is drawn as one fill.
const MAX_SEGMENTS = 20;

function QuestionProgress({ number, total }: { number: number; total: number }) {
  const { t } = useTranslation();
  const label = t("interviewWindow.progressLabel");
  if (total > MAX_SEGMENTS) {
    return (
      <progress
        aria-label={label}
        max={total}
        value={number - 1}
        className="h-1 w-full overflow-hidden rounded-full [&::-webkit-progress-bar]:bg-border [&::-webkit-progress-value]:bg-primary"
      />
    );
  }
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={number - 1}
      className="flex gap-1"
    >
      {Array.from({ length: total }, (_, index) => (
        <Fill
          key={index}
          amount={index < number ? 1 : 0}
          play={false}
          className="h-1 flex-1 rounded-full bg-border"
          fillClassName={cn(
            "transition-colors duration-(--duration-page)",
            index < number - 1 ? "bg-primary" : "bg-primary/40",
          )}
        />
      ))}
    </div>
  );
}

type TopBarProps = { view: InterviewView; clock: CountdownProps; cameraRef: Ref<HTMLVideoElement> };

function TopBar({ view, clock, cameraRef }: TopBarProps) {
  const { t } = useTranslation();
  const hasStrikes = view.strikes > 0;
  const Shield = hasStrikes ? ShieldAlert : ShieldCheck;

  return (
    <header className="sticky top-0 z-20 border-b bg-card">
      <div className="mx-auto flex h-16 max-w-4xl items-center gap-8 px-6">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <p className="flex items-baseline gap-2 text-sm">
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
          </p>
          {view.totalQuestions !== null && (
            <QuestionProgress number={view.questionNumber} total={view.totalQuestions} />
          )}
        </div>
        <div className="flex shrink-0 items-center gap-4">
          <video
            ref={cameraRef}
            muted
            playsInline
            aria-hidden
            className="h-10 w-14 -scale-x-100 rounded-md bg-foreground object-cover"
          />
          <p
            className={cn(
              "flex items-center gap-1.5 text-sm tabular-nums",
              hasStrikes ? "font-medium text-warning" : "text-muted-foreground",
            )}
          >
            <Shield aria-hidden className="size-4" />
            {t("interviewWindow.strikes", { count: view.strikes, max: view.maxStrikes })}
          </p>
          <span aria-hidden className="h-6 w-px bg-border" />
          <Countdown {...clock} />
        </div>
      </div>
    </header>
  );
}

function Body() {
  const { view, isError, receivedAt } = useInterviewView();
  const cameraRef = useCameraVision(view?.phase === "active" || view?.phase === "answering");
  const health = useInterviewHealth(view?.questionNumber ?? 0);
  if (isError) return <InterviewError />;
  if (!view) return null;

  switch (view.phase) {
    case "ready":
    case "starting":
    case "startFailed":
      return <PreStartScreen view={view} />;
    case "autoSubmitting":
    case "autoSubmitFailed":
      return <SubmittingScreen view={view} />;
    case "ended":
      return (
        <ScoreScreen
          scorecard={view.scorecard}
          endReason={view.endReason}
          practice={view.practice}
        />
      );
    default:
      break;
  }

  const isLast = view.totalQuestions !== null && view.questionNumber >= view.totalQuestions;
  const clock = { remainingMs: view.remainingMs, receivedAt, running: view.phase === "active" };

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar view={view} clock={clock} cameraRef={cameraRef} />
      <TimeAnnouncer {...clock} />
      {/* Notices float under the bar, so the question never moves when one comes or goes. */}
      <div className="pointer-events-none fixed inset-x-0 top-20 z-30 flex flex-col items-center gap-2 px-6">
        <RestoredNotice />
        <TimeWarning {...clock} />
        <CameraHint suppressed={view.warning !== null} />
      </div>
      <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-6 pt-8">
        {view.question && (
          <Swap id={view.questionNumber} className="flex flex-1 flex-col">
            <QuestionPanel
              key={view.questionNumber}
              question={view.question}
              questionNumber={view.questionNumber}
              isLast={isLast}
              isSending={view.phase === "answering"}
              initialDraft={view.draft}
              remainingMs={view.remainingMs}
              status={<StatusLine {...health} />}
            />
          </Swap>
        )}
      </div>
      {view.warning && <ViolationWarning warning={view.warning} />}
    </div>
  );
}

export function InterviewScreen() {
  return (
    <main className="min-h-screen bg-background">
      <Body />
      <ExitDialog />
    </main>
  );
}
