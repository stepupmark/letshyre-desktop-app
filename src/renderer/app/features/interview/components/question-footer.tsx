import { ArrowRight, CircleCheck } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { useSlow } from "../hooks/use-slow";
import { LeaveButton } from "./leave-button";
import { SendingLine } from "./sending-line";

export type DraftState = "none" | "saving" | "saved";

// A quicker reply shows no line at all.
export const WAIT_SHOWN_AFTER_MS = 400;
const LONG_WAIT_MS = 10_000;

type QuestionFooterProps = {
  questionNumber: number;
  busy: boolean;
  // This question has just taken the place of the last one.
  arrived: boolean;
  // How much of a recording has been sent, while it uploads.
  progress: number | null;
  clockRunning: boolean;
  practice: boolean;
  // The last try failed, so the main button sends it again.
  onResend: (() => void) | null;
  paused: boolean;
  isLast: boolean;
  draft: DraftState;
  status: ReactNode;
  onLeave: () => void;
  onNext: () => void;
  canFinish: () => boolean;
};

export function QuestionFooter({
  questionNumber,
  busy,
  arrived,
  progress,
  clockRunning,
  practice,
  onResend,
  paused,
  isLast,
  draft,
  status,
  onLeave,
  onNext,
  canFinish,
}: QuestionFooterProps) {
  const { t } = useTranslation("questions");
  const { t: tDesktop } = useTranslation();
  const finalId = useId();
  const [isConfirming, setIsConfirming] = useState(false);
  const waiting = useSlow(busy, WAIT_SHOWN_AFTER_MS);
  const long = useSlow(busy, LONG_WAIT_MS);
  const overdue = waiting && clockRunning && !practice;
  const waitNote = overdue
    ? t("wait.clockRunning")
    : long
      ? t("wait.long")
      : waiting && progress !== null
        ? t("wait.recording")
        : null;
  const idleLabel = onResend
    ? t("shell.sendAgain")
    : t(isLast ? "shell.submitInterview" : "shell.nextQuestion");
  const busyLabel = !isLast
    ? t("wait.next", { number: questionNumber + 1 })
    : t(practice ? "shell.submitting" : "wait.score");

  return (
    <footer className="sticky bottom-0 z-10 mt-auto border-t bg-card cramped:relative">
      <SendingLine
        state={waiting ? "sending" : arrived && !busy ? "sent" : "idle"}
        progress={progress}
      />
      <div className="mx-auto flex min-h-18 w-full max-w-interview flex-wrap items-center gap-x-3 gap-y-2 px-5 py-2.5 sm:px-8 lg:px-12 short:min-h-15.5">
        <div className="flex min-w-0 flex-1 basis-40 flex-wrap items-center gap-x-6 gap-y-0.5 text-sm">
          {busy ? (
            <p role="status" className="text-muted-foreground">
              {waitNote ?? (
                <span className="sr-only">
                  {tDesktop(
                    isLast ? "interviewWindow.sendingFinal" : "interviewWindow.preparingNext",
                  )}
                </span>
              )}
            </p>
          ) : draft === "none" ? (
            status
          ) : (
            <p className="flex items-center gap-2 text-muted-foreground">
              {draft === "saved" && <CircleCheck aria-hidden className="size-4 text-success" />}
              {t(draft === "saved" ? "shell.draftSaved" : "shell.saving")}
            </p>
          )}
        </div>
        <span className="sr-only" id={finalId}>
          {t("shell.answersFinal")}
        </span>
        <LeaveButton onLeave={onLeave} />
        <Button
          className={cn(
            "grid h-10 press px-4",
            busy &&
              "disabled:bg-brand-muted disabled:text-brand-text disabled:opacity-100 disabled:transition-colors",
          )}
          disabled={busy}
          aria-describedby={finalId}
          onClick={() => {
            if (onResend) onResend();
            else if (!isLast) onNext();
            else if (canFinish()) setIsConfirming(true);
          }}
        >
          {/* Both labels share one cell, so the button keeps its width. */}
          <span
            className={cn(
              "col-start-1 row-start-1 inline-flex items-center justify-center gap-1.5",
              busy && "invisible",
            )}
          >
            {idleLabel}
            <ArrowRight aria-hidden className="rtl:-scale-x-100" />
          </span>
          <span className={cn("col-start-1 row-start-1", !busy && "invisible")}>{busyLabel}</span>
        </Button>
      </div>

      <ConfirmDialog
        open={isConfirming && !paused}
        title={t("shell.finalConfirmTitle")}
        body={t("shell.finalConfirmBody")}
        cancelLabel={t("shell.goBack")}
        confirmLabel={t("shell.submitInterview")}
        onCancel={() => setIsConfirming(false)}
        onConfirm={() => {
          setIsConfirming(false);
          onNext();
        }}
      />
    </footer>
  );
}
