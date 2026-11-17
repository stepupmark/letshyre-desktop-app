import { ShieldCheck, ShieldAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useCameraVision } from "@/features/vision";
import { useInterviewView } from "../hooks/useInterviewView";
import { CameraHint } from "./CameraHint";
import { Countdown, TimeWarning } from "./Countdown";
import { ExitDialog } from "./ExitDialog";
import { InterviewError } from "./InterviewError";
import { PreStartScreen } from "./PreStartScreen";
import { QuestionPanel } from "./QuestionPanel";
import { RestoredNotice } from "./RestoredNotice";
import { ScoreScreen } from "./ScoreScreen";
import { StatusLine } from "./StatusLine";
import { SubmittingScreen } from "./SubmittingScreen";
import { ViolationWarning } from "./ViolationWarning";

function Body() {
  const { t } = useTranslation("interview");
  const { t: tDesktop } = useTranslation();
  const { view, isError, receivedAt } = useInterviewView();
  const cameraRef = useCameraVision(view?.phase === "active" || view?.phase === "answering");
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
  const Shield = view.strikes > 0 ? ShieldAlert : ShieldCheck;
  const clock = {
    remainingMs: view.remainingMs,
    receivedAt,
    running: view.phase === "active",
  };

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 p-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <img src="/logo.png" alt="LetsHyre" className="h-7" />
          {view.practice && (
            <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-foreground">
              {tDesktop("practice.badge")}
            </span>
          )}
          <span className="text-sm font-medium text-muted-foreground">
            {view.totalQuestions === null
              ? tDesktop("interviewWindow.question", { number: view.questionNumber })
              : tDesktop("interviewWindow.questionOf", {
                  number: view.questionNumber,
                  total: view.totalQuestions,
                })}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <video
            ref={cameraRef}
            muted
            playsInline
            aria-hidden
            className="h-12 w-16 -scale-x-100 rounded-md bg-black object-cover"
          />
          <span className="flex items-center gap-1.5 text-sm">
            <Shield
              aria-hidden
              className={view.strikes > 0 ? "size-4 text-destructive" : "size-4 text-primary"}
            />
            {view.strikes > 0
              ? t("header.complianceFlags", { violations: view.strikes, max: view.maxStrikes })
              : t("header.complianceSecure")}
          </span>
          <Countdown {...clock} />
        </div>
      </header>

      <StatusLine questionNumber={view.questionNumber} />
      <RestoredNotice />
      <TimeWarning {...clock} />
      <CameraHint suppressed={view.warning !== null} />
      {view.question && (
        <QuestionPanel
          key={view.questionNumber}
          question={view.question}
          questionNumber={view.questionNumber}
          isLast={isLast}
          isSending={view.phase === "answering"}
          initialDraft={view.draft}
          remainingMs={view.remainingMs}
        />
      )}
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
