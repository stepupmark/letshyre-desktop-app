import { useState } from "react";
import type { ViolationCode } from "@shared/interview/violation-policy";
import { useCameraVision } from "@/features/vision";
import { cn } from "@/lib/cn";
import { useInterviewView } from "../hooks/use-interview-view";
import { CameraHint } from "./camera-hint";
import { TimeAnnouncer, TimeWarning } from "./countdown";
import { ExitDialog } from "./exit-dialog";
import { InterviewError } from "./interview-error";
import { InterviewHeader } from "./interview-header";
import { SavedNotice, useInterviewHealth } from "./interview-health";
import { InterviewRail } from "./interview-rail";
import { Preparing, PreStartScreen } from "./pre-start-screen";
import { QuestionPanel } from "./question-panel";
import { RestoredNotice } from "./restored-notice";
import { ScoreScreen } from "./score-screen";
import { SubmittingScreen } from "./submitting-screen";
import { ViolationWarning } from "./violation-warning";

function Body({ onLeave }: { onLeave: () => void }) {
  const { view, isError, receivedAt } = useInterviewView();
  const [cameraChecked, setCameraChecked] = useState(false);
  const [voiceChecked, setVoiceChecked] = useState(false);
  const cameraRef = useCameraVision(view?.phase === "active" || view?.phase === "answering");
  const health = useInterviewHealth(view?.questionNumber ?? 0);
  const [lastStrike, setLastStrike] = useState<ViolationCode | null>(null);
  const warning = view?.warning;
  if (warning?.kind === "strike" && warning.code !== lastStrike) setLastStrike(warning.code);
  if (isError) return <InterviewError />;
  if (!view) {
    return (
      <div className="grid min-h-screen place-items-center px-6">
        <div className="flex w-full max-w-md flex-col gap-4">
          <Preparing>
            <span aria-hidden className="h-8" />
          </Preparing>
        </div>
      </div>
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
  const isCode = view.question?.kind === "code" && view.question.options.length === 0;

  return (
    <div className="flex min-h-screen flex-col" data-interview>
      <InterviewHeader view={view} clock={clock} health={health.health} />
      <TimeAnnouncer {...clock} />
      <div
        className={cn(
          "mx-auto grid w-full max-w-workspace flex-1 grid-rows-[auto_1fr] gap-4 px-4 py-4 sm:px-6 sm:py-6 lg:grid-rows-1 lg:gap-8",
          isCode ? "lg:grid-cols-[15rem_minmax(0,1fr)]" : "lg:grid-cols-[17rem_minmax(0,1fr)]",
        )}
      >
        <InterviewRail
          cameraRef={cameraRef}
          onCameraFrame={view.practice ? () => setCameraChecked(true) : undefined}
          health={health.health}
          practice={view.practice}
          strikes={view.strikes}
          maxStrikes={view.maxStrikes}
          lastStrike={lastStrike}
        />
        <div className="flex min-w-0 flex-col gap-4">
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
              totalQuestions={view.totalQuestions}
              isLast={isLast}
              practice={view.practice}
              onPracticeVoice={() => setVoiceChecked(true)}
              isSending={view.phase === "answering"}
              initialDraft={view.draft}
              remainingMs={view.remainingMs}
              status={<SavedNotice saved={health.saved} />}
              onLeave={onLeave}
            />
          )}
        </div>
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
