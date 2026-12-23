import { useMutation } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { AnswerInput, Question } from "@shared/interview/interview.schema";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { saveVoice } from "../services/interview.service";
import { answerMutation } from "../mutations/interview.mutations";
import { useAnswerDraft } from "../hooks/use-answer-draft";
import { useSlow } from "../hooks/use-slow";
import { MISSING_ANSWER, answerKindOf } from "../lib/answer-kind";
import { AnswerField } from "./answer-field";
import { CodeBlock, QuestionContent } from "@/components/question-content";
import { QuestionFooter, type DraftState } from "./question-footer";
import { QuestionSkeleton } from "./question-skeleton";
import type { Recording } from "./voice-recorder";

const SHORT_QUESTION = 100;
const MEDIUM_QUESTION = 240;
const SKELETON_AFTER_MS = 1000;

type QuestionPanelProps = {
  question: Question;
  questionNumber: number;
  totalQuestions: number | null;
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
  totalQuestions,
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

  const onPartial = (take: Pick<Recording, "audio" | "mimeType"> | null) => {
    if (!practice) void saveVoice({ questionNumber, take }).catch(() => undefined);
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
  const showSkeleton = useSlow(busy && !isLast, SKELETON_AFTER_MS);
  const showMissing = missing && payload() === null;
  const errorId = showMissing ? missingId : undefined;
  const draftState: DraftState =
    kind === "voice" || draft.saveFailed || !draft.answer.trim()
      ? "none"
      : draft.saved
        ? "saved"
        : "saving";

  return (
    <div className="flex flex-1 flex-col rounded-xl border bg-card">
      {showSkeleton && <QuestionSkeleton />}
      <section
        aria-busy={busy}
        inert={busy}
        hidden={showSkeleton}
        className="flex flex-col gap-6 px-5 pt-6 pb-7 sm:px-8 sm:pt-7"
      >
        <div className="flex flex-col gap-5 border-b pb-6">
          <div className="flex items-center justify-between gap-4">
            <h2
              ref={headingRef}
              tabIndex={-1}
              className="scroll-mt-28 rounded-md bg-brand-muted px-2.5 py-1 text-xs font-medium text-brand-text focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {badge}
            </h2>
            <span className="text-xs font-medium text-muted-foreground tabular-nums">
              {totalQuestions === null
                ? tDesktop("interviewWindow.question", { number: questionNumber })
                : tDesktop("interviewWindow.questionOf", {
                    number: questionNumber,
                    total: totalQuestions,
                  })}
            </span>
          </div>
          <QuestionContent
            source={question.text}
            className={cn(
              "max-w-prose text-pretty wrap-anywhere",
              question.text.length <= SHORT_QUESTION
                ? "text-step font-bold [&_p]:leading-snug"
                : question.text.length <= MEDIUM_QUESTION
                  ? "text-section font-bold [&_p]:leading-snug"
                  : "text-label",
            )}
          />
          {question.codeSnippet && <CodeBlock code={question.codeSnippet} />}
        </div>

        <div ref={answerRef} className="flex min-w-0 flex-col gap-4">
          <AnswerField
            kind={kind}
            question={question}
            questionNumber={questionNumber}
            label={badge}
            draft={draft}
            recording={recording}
            onRecorded={onRecorded}
            onPartial={onPartial}
            remainingMs={remainingMs}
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

      <QuestionFooter
        busy={busy}
        isLast={isLast}
        draft={draftState}
        status={status}
        onLeave={onLeave}
        onNext={submit}
        canFinish={() => requireAnswer() !== null}
      />
    </div>
  );
}
