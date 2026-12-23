import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StageLayout } from "@/components/stage";
import { useCameraVision } from "@/features/vision";
import { cn } from "@/lib/cn";
import { useInterviewView } from "../hooks/use-interview-view";
import { CameraHint } from "./camera-hint";
import { TimeAnnouncer, TimeWarning } from "./countdown";
import { ExitDialog } from "./exit-dialog";
import { InterviewError } from "./interview-error";
import { HealthProblems, SavedNotice, useInterviewHealth } from "./interview-health";
import { InterviewStage } from "./interview-stage";
import { Preparing, PreStartScreen } from "./pre-start-screen";
import { QuestionPanel } from "./question-panel";
import { QuestionProgress } from "./question-progress";
import { RestoredNotice } from "./restored-notice";
import { ScoreScreen } from "./score-screen";
import { SubmittingScreen } from "./submitting-screen";
import { ViolationWarning } from "./violation-warning";

function Body({ onLeave }: { onLeave: () => void }) {
  const { t } = useTranslation();
  const { view, isError, receivedAt } = useInterviewView();
  const [isOpening, setIsOpening] = useState(false);
  const [cameraChecked, setCameraChecked] = useState(false);
  const [voiceChecked, setVoiceChecked] = useState(false);
  const cameraRef = useCameraVision(view?.phase === "active" || view?.phase === "answering");
  const health = useInterviewHealth(view?.questionNumber ?? 0);
  if (isError) return <InterviewError />;
  if (!view) return <Preparing />;
  // Only the first question opens the door; a reload mid-interview goes straight back in.
  if (!isOpening && (view.phase === "ready" || view.phase === "starting")) setIsOpening(true);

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
    <div data-interview>
      <h1 className="sr-only">{t("interviewWindow.title")}</h1>
      <TimeAnnouncer {...clock} />
      <StageLayout
        split="interview"
        className={cn(isOpening && "bg-surface-tint")}
        stage={
          <InterviewStage
            view={view}
            clock={clock}
            health={health.health}
            cameraRef={cameraRef}
            onCameraFrame={view.practice ? () => setCameraChecked(true) : undefined}
            onLeave={onLeave}
          >
            <div className="flex flex-col gap-2">
              <HealthProblems health={health.health} />
              <TimeWarning {...clock} />
              <CameraHint suppressed={view.warning !== null} />
              <RestoredNotice />
            </div>
          </InterviewStage>
        }
      >
        <div
          className={cn(
            // The editor fills the sheet, so the sheet needs a height of its own.
            "flex min-w-0 flex-col bg-card xl:not-cramped:has-data-[question=code]:h-dvh",
            isOpening && "animate-door-uncover",
          )}
        >
          <QuestionProgress number={view.questionNumber} total={view.totalQuestions} />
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
              status={<SavedNotice saved={health.saved} />}
            />
          )}
        </div>
      </StageLayout>
      {view.warning && <ViolationWarning warning={view.warning} />}
    </div>
  );
}

export function InterviewScreen() {
  const [leaving, setLeaving] = useState(false);
  return (
    <main className="min-h-screen bg-card">
      <Body onLeave={() => setLeaving(true)} />
      <ExitDialog open={leaving} onOpenChange={setLeaving} />
    </main>
  );
}
