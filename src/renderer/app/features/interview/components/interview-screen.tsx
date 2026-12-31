import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useCameraVision } from "@/features/vision";
import { useInterviewView } from "../hooks/use-interview-view";
import { useSlow } from "../hooks/use-slow";
import { cn } from "@/lib/cn";
import { CameraHint } from "./camera-hint";
import { ConnectionScreen } from "./connection-screen";
import { TimeAnnouncer, TimeWarning } from "./countdown";
import { ExitDialog } from "./exit-dialog";
import { InterviewError } from "./interview-error";
import { HealthProblems, SavedNotice, useInterviewHealth } from "./interview-health";
import { LeaveButton } from "./leave-button";
import { Preparing, PreStartScreen } from "./pre-start-screen";
import { WAIT_SHOWN_AFTER_MS } from "./question-footer";
import { QuestionPanel } from "./question-panel";
import { QuestionHeader } from "./question-header";
import { RestoredNotice } from "./restored-notice";
import { ScoreScreen } from "./score-screen";
import { SidePanel } from "./side-panel";
import { SubmittingScreen } from "./submitting-screen";
import { ViolationWarning } from "./violation-warning";

function Body({ leaving, onLeave }: { leaving: boolean; onLeave: () => void }) {
  const { t } = useTranslation();
  const { view, isError, receivedAt } = useInterviewView();
  const [cameraChecked, setCameraChecked] = useState(false);
  const [voiceChecked, setVoiceChecked] = useState(false);
  const cameraRef = useCameraVision(view?.phase === "active" || view?.phase === "answering");
  const health = useInterviewHealth(view?.questionNumber ?? 0);
  const waiting = useSlow(view?.phase === "answering", WAIT_SHOWN_AFTER_MS);
  if (isError) return <InterviewError />;
  if (!view) return <Preparing />;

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
  const isOnline = view.connection.state === "online";
  const clock = { remainingMs: view.remainingMs, receivedAt, running: view.clockRunning };

  return (
    <div data-interview>
      <h1 className="sr-only">{t("interviewWindow.title")}</h1>
      <TimeAnnouncer {...clock} />
      <div className="grid min-h-dvh content-start md:not-cramped:grid-cols-[clamp(17rem,27%,24rem)_minmax(0,1fr)] md:not-cramped:content-stretch">
        <SidePanel
          view={view}
          health={health.health}
          cameraRef={cameraRef}
          onCameraFrame={view.practice ? () => setCameraChecked(true) : undefined}
        >
          <div className="flex flex-col gap-2">
            {/* The reconnect screen says it better. */}
            <HealthProblems
              health={{ ...health.health, online: health.health.online || !isOnline }}
            />
            <TimeWarning {...clock} />
            <CameraHint suppressed={view.warning !== null} />
            <RestoredNotice />
          </div>
        </SidePanel>
        {/* The editor fills the window, so a coding question needs a height of its own. */}
        <div
          className={cn(
            "flex min-w-0 flex-col md:not-cramped:border-s",
            isOnline && "md:not-cramped:has-data-[question=code]:h-dvh",
          )}
        >
          <QuestionHeader
            view={view}
            clock={clock}
            waiting={waiting}
            arrived={health.saved !== null}
          />
          <ConnectionScreen view={view} receivedAt={receivedAt} onLeave={onLeave} />
          {view.question ? (
            <QuestionPanel
              key={view.questionNumber}
              paused={!isOnline}
              question={view.question}
              questionNumber={view.questionNumber}
              isLast={isLast}
              practice={view.practice}
              onPracticeVoice={() => setVoiceChecked(true)}
              isSending={view.phase === "answering"}
              arrived={health.saved !== null}
              clockRunning={view.clockRunning}
              signInNeeded={view.signInNeeded && isOnline && !view.warning && !leaving}
              initialDraft={view.draft}
              remainingMs={view.remainingMs}
              status={<SavedNotice saved={health.saved} />}
              onLeave={onLeave}
            />
          ) : (
            <div className="flex justify-end px-5 sm:px-8 lg:px-12">
              <LeaveButton onLeave={onLeave} />
            </div>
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
    <main className="min-h-screen bg-card">
      <Body leaving={leaving} onLeave={() => setLeaving(true)} />
      <ExitDialog open={leaving} onOpenChange={setLeaving} />
    </main>
  );
}
