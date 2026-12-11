import { useMutation } from "@tanstack/react-query";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { AnswerInput, Question } from "@shared/interview/interview.schema";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/cn";
import { saveVoice } from "../services/interview.service";
import { answerMutation } from "../mutations/interview.mutations";
import { useAnswerDraft } from "../hooks/use-answer-draft";
import { MISSING_ANSWER, answerKindOf } from "../lib/answer-kind";
import { AnswerField } from "./answer-field";
import { CodeBlock, QuestionContent } from "./question-content";
import type { Recording } from "./voice-recorder";

type QuestionPanelProps = {
  question: Question;
  questionNumber: number;
  isLast: boolean;
  practice: boolean;
  onPracticeVoice: () => void;
  isSending: boolean;
  initialDraft: string;
  remainingMs: number;
  status: ReactNode;
  onLeave: () => void;
};

const useBadge = (question: Question): string => {
  const { t } = useTranslation("questions");
  if (question.kind === "mcq") return t("mcq.badge");
  if (question.kind === "voice") return t("voice.badge");
  if (question.kind === "code") {
    return question.options.length > 0 ? t("code.badgePseudocode") : t("code.badgeCoding");
  }
  return t("typing.badge");
};

export function QuestionPanel({
  question,
  questionNumber,
  isLast,
  practice,
  onPracticeVoice,
  isSending,
  initialDraft,
  remainingMs,
  status,
  onLeave,
}: QuestionPanelProps) {
  const { t } = useTranslation("questions");
  const { t: tDesktop } = useTranslation();
  const badge = useBadge(question);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const answerRef = useRef<HTMLDivElement>(null);
  const missingId = useId();
  useEffect(() => {
    if (document.activeElement === document.body) headingRef.current?.focus();
  }, []);
  const draft = useAnswerDraft(questionNumber, initialDraft, remainingMs);
  const [recording, setRecording] = useState<Recording | null>(null);
  const [failedRecording, setFailedRecording] = useState<Recording | null>(null);
  const recordingRevision = useRef(0);
  const [missing, setMissing] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const send = useMutation(answerMutation());
  const kind = answerKindOf(question);

  const keepRecording = async (take: Recording) => {
    const { audio, mimeType } = take;
    const revision = ++recordingRevision.current;
    try {
      await saveVoice({ questionNumber, take: { audio, mimeType } });
      if (revision === recordingRevision.current) setFailedRecording(null);
    } catch {
      if (revision === recordingRevision.current) setFailedRecording(take);
    }
  };

  const onRecorded = (take: Recording) => {
    setRecording(take);
    if (practice) {
      onPracticeVoice();
      return;
    }
    void keepRecording(take);
  };

  const payload = (): AnswerInput | null => {
    if (kind === "voice") {
      return recording
        ? { kind: "audio", audio: recording.audio, mimeType: recording.mimeType }
        : null;
    }
    const { answer } = draft;
    return answer.trim() ? { kind: "text", answer, typing: draft.stats() } : null;
  };

  const requireAnswer = () => {
    const input = payload();
    setMissing(!input);
    if (!input)
      answerRef.current
        ?.querySelector<HTMLElement>("textarea, [role='radio'][tabindex='0'], button:enabled")
        ?.focus();
    return input;
  };

  const submit = () => {
    const input = requireAnswer();
    if (input) send.mutate(input);
  };

  const busy = isSending || send.isPending;
  const showMissing = missing && payload() === null;
  const errorId = showMissing ? missingId : undefined;

  return (
    <div className="flex flex-1 flex-col gap-4">
      <section
        aria-busy={busy}
        inert={busy}
        className={cn(
          "grid items-start overflow-hidden rounded-2xl border bg-card shadow-sm",
          kind === "code" && "xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]",
        )}
      >
        <div
          className={cn(
            "flex min-w-0 flex-col gap-3 border-b bg-muted/35 p-4 sm:p-6",
            kind === "code" && "xl:border-e xl:border-b-0",
          )}
        >
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="w-fit scroll-mt-28 rounded-md bg-brand-muted px-2.5 py-1 text-sm font-semibold text-brand-text focus-visible:ring-2 focus-visible:ring-ring"
          >
            {badge}
          </h2>
          <QuestionContent
            source={question.text}
            className="max-w-[68ch] text-lg leading-relaxed font-medium wrap-anywhere"
          />
          {question.codeSnippet && <CodeBlock code={question.codeSnippet} />}
        </div>

        <div ref={answerRef} className="flex min-w-0 flex-col gap-4 p-4 sm:p-6">
          <AnswerField
            kind={kind}
            question={question}
            questionNumber={questionNumber}
            label={badge}
            draft={draft}
            recording={recording}
            onRecorded={onRecorded}
            practice={practice}
            errorId={errorId}
          />
          {showMissing && (
            <Alert id={missingId} variant="destructive">
              <AlertDescription>{t(MISSING_ANSWER[kind])}</AlertDescription>
            </Alert>
          )}
          {send.isError && (
            <Alert variant="destructive">
              <AlertDescription>
                {t("shell.submitFailed")}{" "}
                <button type="button" className="font-medium underline" onClick={submit}>
                  {t("shell.retry")}
                </button>
              </AlertDescription>
            </Alert>
          )}
          {(failedRecording || draft.saveFailed) && !send.isError && (
            <Alert variant="destructive">
              <AlertDescription>
                {t("shell.draftFailed", {
                  defaultValue: "Your draft is visible here, but its backup failed.",
                })}{" "}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    failedRecording ? void keepRecording(failedRecording) : draft.flushDraft()
                  }
                >
                  {t("shell.retry")}
                </Button>
              </AlertDescription>
            </Alert>
          )}
        </div>
      </section>

      <footer className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border bg-card px-4 py-3 sm:px-5">
        <div className="me-auto min-w-0">
          {busy ? (
            <p role="status" className="flex items-center gap-2 text-sm font-medium">
              <LoaderCircle aria-hidden className="size-4 animate-spin" />
              {isLast
                ? tDesktop("interviewWindow.sendingFinal")
                : tDesktop("interviewWindow.preparingNext")}
            </p>
          ) : (
            status
          )}
        </div>
        <span className="sr-only" id={`${missingId}-final`}>
          {t("shell.answersFinal")}
        </span>
        <Button variant="ghost" size="lg" onClick={onLeave}>
          {tDesktop("interviewWindow.exitButton")}
        </Button>
        <Button
          size="lg"
          disabled={busy}
          aria-describedby={`${missingId}-final`}
          onClick={() => {
            if (!isLast) submit();
            else if (requireAnswer()) setIsConfirming(true);
          }}
        >
          {busy
            ? t("shell.submitting")
            : isLast
              ? t("shell.submitInterview")
              : t("shell.nextQuestion")}
          {!busy && <ArrowRight aria-hidden className="rtl:-scale-x-100" />}
        </Button>
      </footer>

      <Dialog open={isConfirming} onOpenChange={setIsConfirming}>
        <DialogContent>
          <DialogTitle>{t("shell.finalConfirmTitle")}</DialogTitle>
          <DialogDescription>{t("shell.finalConfirmBody")}</DialogDescription>
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setIsConfirming(false)}>
              {t("shell.goBack")}
            </Button>
            <Button
              onClick={() => {
                setIsConfirming(false);
                submit();
              }}
            >
              {t("shell.submitInterview")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
