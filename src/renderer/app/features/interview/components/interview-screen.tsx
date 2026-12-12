import { ShieldAlert, ShieldCheck } from "lucide-react";
import { useState, type Ref } from "react";
import { useTranslation } from "react-i18next";
import type { InterviewView } from "@shared/interview/interview-machine";
import { useCameraVision } from "@/features/vision";
import { DisplayMenu } from "@/features/display";
import { Fill } from "@/components/motion";
import { Loading } from "@/components/loading";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { useInterviewView } from "../hooks/use-interview-view";
import { CameraHint } from "./camera-hint";
import type { ClockProps } from "../hooks/use-time-left";
import { Countdown, TimeAnnouncer, TimeWarning } from "./countdown";
import { ExitDialog } from "./exit-dialog";
import { InterviewError } from "./interview-error";
import { PreStartScreen } from "./pre-start-screen";
import { QuestionPanel } from "./question-panel";
import { RestoredNotice } from "./restored-notice";
import { ScoreScreen } from "./score-screen";
import { StatusLine, useInterviewHealth } from "./status-line";
import { SubmittingScreen } from "./submitting-screen";
import { ViolationWarning } from "./violation-warning";

const MAX_SEGMENTS = 20;

function QuestionProgress({ number, total }: { number: number; total: number }) {
  const { t } = useTranslation();
  const label = t("interviewWindow.progressLabel");
  const valueText = t("interviewWindow.progressValue", { answered: number - 1, total });
  if (total > MAX_SEGMENTS) {
    return (
      <progress
        aria-label={label}
        aria-valuetext={valueText}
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
      aria-valuetext={valueText}
      className="flex gap-1"
    >
      {Array.from({ length: total }, (_, index) => (
        <Fill
          key={index}
          amount={index < number ? 1 : 0}
          play={false}
          className="h-1 flex-1 rounded-full bg-border"
          fillClassName={cn(
            "transition-colors duration-(--duration-base)",
            index < number - 1 ? "bg-primary" : "bg-primary/40",
          )}
        />
      ))}
    </div>
  );
}

type TopBarProps = {
  view: InterviewView;
  clock: ClockProps;
  cameraRef: Ref<HTMLVideoElement>;
  onCameraFrame: (() => void) | undefined;
};

function TopBar({ view, clock, cameraRef, onCameraFrame }: TopBarProps) {
  const { t } = useTranslation();
  const hasStrikes = view.strikes > 0;
  const Shield = hasStrikes ? ShieldAlert : ShieldCheck;

  return (
    <header className="z-20 border-b bg-card lg:sticky lg:top-0">
      <div className="mx-auto flex min-h-16 max-w-workspace flex-wrap items-center gap-x-8 gap-y-3 px-4 py-3 sm:px-6">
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
            <QuestionProgress number={view.questionNumber} total={view.totalQuestions} />
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <video
            ref={cameraRef}
            onLoadedData={onCameraFrame}
            muted
            playsInline
            aria-hidden
            className="h-11 w-16 -scale-x-100 rounded-md bg-foreground object-cover"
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
          <DisplayMenu />
        </div>
      </div>
    </header>
  );
}

function Body({ onLeave }: { onLeave: () => void }) {
  const { t } = useTranslation();
  const { view, isError, receivedAt } = useInterviewView();
  const [cameraChecked, setCameraChecked] = useState(false);
  const [voiceChecked, setVoiceChecked] = useState(false);
  const cameraRef = useCameraVision(view?.phase === "active" || view?.phase === "answering");
  const health = useInterviewHealth(view?.questionNumber ?? 0);
  if (isError) return <InterviewError />;
  if (!view) {
    return (
      <Loading
        label={t("interviewWindow.loading")}
        className="grid min-h-screen place-items-center px-6"
      >
        <div className="flex w-full max-w-md flex-col items-center gap-4">
          <Skeleton className="size-7 rounded-full" />
          <Skeleton className="h-6 w-56" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
      </Loading>
    );
  }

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
          cameraChecked={cameraChecked}
          voiceChecked={voiceChecked}
          pendingOnDisk={view.pendingOnDisk}
          submissionRefused={view.submissionRefused}
        />
      );
    default:
      break;
  }

  const isLast = view.totalQuestions !== null && view.questionNumber >= view.totalQuestions;
  const clock = { remainingMs: view.remainingMs, receivedAt, running: view.phase === "active" };

  return (
    <div className="flex min-h-screen flex-col" data-interview>
      <TopBar
        view={view}
        clock={clock}
        cameraRef={cameraRef}
        onCameraFrame={view.practice ? () => setCameraChecked(true) : undefined}
      />
      <TimeAnnouncer {...clock} />
      <div
        className={cn(
          "mx-auto flex w-full flex-1 flex-col gap-4 px-4 py-4 sm:px-6 sm:py-6",
          view.question?.kind === "code" && view.question.options.length === 0
            ? "max-w-workspace"
            : "max-w-interview",
        )}
      >
        <div className="flex flex-col items-start gap-2 empty:hidden">
          <RestoredNotice />
          <TimeWarning {...clock} />
          <CameraHint suppressed={view.warning !== null} />
        </div>
        {view.question && (
          <QuestionPanel
            key={view.questionNumber}
            question={view.question}
            questionNumber={view.questionNumber}
            isLast={isLast}
            practice={view.practice}
            onPracticeVoice={() => setVoiceChecked(true)}
            isSending={view.phase === "answering"}
            initialDraft={view.draft}
            remainingMs={view.remainingMs}
            status={<StatusLine {...health} practice={view.practice} />}
            onLeave={onLeave}
          />
        )}
      </div>
      {view.warning && <ViolationWarning warning={view.warning} />}
    </div>
  );
}

export function InterviewScreen() {
  const [leaving, setLeaving] = useState(false);
  return (
    <main className="min-h-screen bg-background">
      <Body onLeave={() => setLeaving(true)} />
      <ExitDialog open={leaving} onOpenChange={setLeaving} />
    </main>
  );
}
