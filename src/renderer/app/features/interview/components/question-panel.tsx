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
import { CodeBlock, QuestionContent } from "./question-content";
import { CodeEditor } from "./code-editor";
import { useAnswerDraft } from "../hooks/use-answer-draft";
import { OptionList } from "./option-list";
import { TextAnswer } from "./text-answer";
import { VoiceRecorder, type Recording } from "./voice-recorder";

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

// One question and its answer. Main keeps the draft, so auto-submit can send it.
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
  const headingRef = useRef<HTMLDivElement>(null);
  const answerRef = useRef<HTMLDivElement>(null);
  const missingId = useId();
  // A new question replaces the old one, focus included, so screen readers start on it.
  useEffect(() => {
    if (document.activeElement === document.body) headingRef.current?.focus();
  }, []);
  const draft = useAnswerDraft(questionNumber, initialDraft, remainingMs);
  const { answer } = draft;
  const [recording, setRecording] = useState<Recording | null>(null);
  const [missing, setMissing] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const send = useMutation(answerMutation());
  const hasOptions = question.options.length > 0;

  // Main keeps the take too, so time running out before "Next" still sends it.
  const onRecorded = (take: Recording) => {
    setRecording(take);
    if (practice) {
      onPracticeVoice();
      return;
    }
    const kept = { audio: take.audio, mimeType: take.mimeType };
    void saveVoice({ questionNumber, take: kept }).catch(() => undefined);
  };

  const payload = (): AnswerInput | null => {
    if (question.kind === "voice") {
      return recording
        ? { kind: "audio", audio: recording.audio, mimeType: recording.mimeType }
        : null;
    }
    return answer.trim() ? { kind: "text", answer, typing: draft.stats() } : null;
  };

  const submit = () => {
    const input = payload();
    setMissing(!input);
    if (input) {
      send.mutate(input);
      return;
    }
    answerRef.current
      ?.querySelector<HTMLElement>("textarea, [role='radio'][tabindex='0'], button:enabled")
      ?.focus();
  };

  const missingKey =
    question.kind === "voice"
      ? "voice.recordAnswer"
      : hasOptions
        ? "mcq.selectOption"
        : question.kind === "code"
          ? "code.provideAnswer"
          : "typing.provideAnswer";

  const busy = isSending || send.isPending;
  const showMissing = missing && payload() === null;
  const errorId = showMissing ? missingId : undefined;

  return (
    <div className="flex flex-1 flex-col gap-6">
      <section
        aria-busy={busy}
        inert={busy}
        className={cn(
          "flex animate-in flex-col gap-5 rounded-xl border bg-card p-5 duration-(--duration-base) ease-out fade-in-0 sm:p-6",
          busy && "opacity-60",
        )}
      >
        <div
          ref={headingRef}
          tabIndex={-1}
          className="flex scroll-mt-40 flex-col gap-3 rounded-sm outline-none"
        >
          <p className="text-sm text-muted-foreground">{badge}</p>
          <QuestionContent
            source={question.text}
            className="max-w-[70ch] text-xl leading-snug font-medium text-pretty"
          />
          {question.codeSnippet && <CodeBlock code={question.codeSnippet} />}
        </div>

        <div ref={answerRef} className="contents">
          {hasOptions ? (
            <OptionList
              options={question.options}
              selected={answer}
              onSelect={draft.choose}
              label={badge}
              errorId={errorId}
            />
          ) : question.kind === "code" ? (
            <CodeEditor
              value={answer}
              onChange={draft.edit}
              onBlur={draft.flushDraft}
              questionNumber={questionNumber}
              errorId={errorId}
            />
          ) : question.kind === "voice" ? (
            <VoiceRecorder
              recording={recording}
              onRecorded={onRecorded}
              maxTakeMs={practice ? 30_000 : undefined}
            />
          ) : (
            <TextAnswer
              value={answer}
              label={badge}
              onChange={draft.edit}
              onBlur={draft.flushDraft}
              errorId={errorId}
            />
          )}
        </div>

        {showMissing && (
          <Alert id={missingId} variant="destructive">
            <AlertDescription>{t(missingKey)}</AlertDescription>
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
      </section>

      <footer className="sticky bottom-0 z-10 -mx-6 mt-auto flex flex-wrap items-center gap-x-6 gap-y-2 border-t bg-background px-6 py-3">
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
        <p className="hidden text-sm text-muted-foreground xl:block">{t("shell.answersFinal")}</p>
        <Button variant="ghost" size="lg" onClick={onLeave}>
          {tDesktop("interviewWindow.exitButton")}
        </Button>
        <Button
          size="lg"
          disabled={busy}
          onClick={() => (isLast ? setIsConfirming(true) : submit())}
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
