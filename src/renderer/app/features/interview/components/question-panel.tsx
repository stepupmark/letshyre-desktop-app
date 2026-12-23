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
import type { Recording } from "../hooks/use-answer-recorder";
import { useSlow } from "../hooks/use-slow";
import { MISSING_ANSWER, answerKindOf } from "../lib/answer-kind";
import { AnswerField } from "./answer-field";
import { CodeBlock, QuestionContent } from "@/components/question-content";
import { QuestionFooter, type DraftState } from "./question-footer";
import { QuestionSkeleton } from "./question-skeleton";
import { TextCount } from "./text-answer";

const SHORT_QUESTION = 100;
const MEDIUM_QUESTION = 240;
const SKELETON_AFTER_MS = 1000;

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
}: QuestionPanelProps) {
  const { t } = useTranslation("questions");
  const badge = useBadge(question);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const answerRef = useRef<HTMLDivElement>(null);
  const missingId = useId();
  const countId = useId();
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

  const codeBesideOptions = kind === "options" && Boolean(question.codeSnippet);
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
    <div data-question={kind} className="flex min-h-0 flex-1 flex-col">
      {showSkeleton && <QuestionSkeleton />}
      <section
        aria-busy={busy}
        inert={busy}
        hidden={showSkeleton}
        className={cn(
          "flex w-full flex-1 flex-col gap-7 px-5 pt-6 pb-8 sm:px-8 lg:px-12 short:gap-5 short:pt-5",
          kind !== "code" && "max-w-workspace",
          kind === "code" &&
            "min-h-0 xl:not-cramped:mt-5 xl:not-cramped:grid xl:not-cramped:grid-cols-[2fr_3fr] xl:not-cramped:grid-rows-1 xl:not-cramped:gap-0 xl:not-cramped:border-t xl:not-cramped:p-0",
          codeBesideOptions &&
            "xl:not-cramped:grid xl:not-cramped:flex-none xl:not-cramped:grid-cols-2 xl:not-cramped:gap-x-8",
        )}
      >
        <div
          className={cn(
            "flex min-w-0 flex-col gap-4",
            kind === "code" &&
              "xl:not-cramped:overflow-y-auto xl:not-cramped:px-8 xl:not-cramped:py-6 xl:not-cramped:ps-12",
            codeBesideOptions && "xl:not-cramped:contents",
          )}
        >
          <div className="flex flex-col gap-3 xl:not-cramped:col-span-full">
            <h2
              ref={headingRef}
              tabIndex={-1}
              className="scroll-mt-6 text-sm font-medium text-brand-text outline-none"
            >
              {badge}
            </h2>
            <QuestionContent
              source={question.text}
              className={cn(
                "max-w-prose wrap-anywhere",
                question.text.length <= SHORT_QUESTION
                  ? "text-step font-medium"
                  : question.text.length <= MEDIUM_QUESTION
                    ? "text-heading font-medium"
                    : "text-reading",
              )}
            />
          </div>
          {question.codeSnippet && <CodeBlock code={question.codeSnippet} />}
        </div>

        <div
          ref={answerRef}
          className={cn(
            "flex min-w-0 flex-col gap-4",
            (kind === "code" || kind === "text") && "min-h-0 flex-1",
            kind === "code" && "xl:not-cramped:gap-0 xl:not-cramped:border-s",
          )}
        >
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
            countId={countId}
            errorId={errorId}
          />
          <div
            className={cn(
              "flex flex-col gap-3 empty:hidden",
              kind === "code" && "xl:not-cramped:p-4",
            )}
          >
            {showMissing && (
              <Alert id={missingId} variant="destructive">
                <AlertDescription>{t(MISSING_ANSWER[kind])}</AlertDescription>
              </Alert>
            )}
            {send.isError && (
              <Alert variant="destructive">
                <AlertDescription>
                  {t("shell.submitFailed")}{" "}
                  <Button variant="link" className="h-auto p-0 text-destructive" onClick={submit}>
                    {t("shell.retry")}
                  </Button>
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
        </div>
      </section>

      <QuestionFooter
        busy={busy}
        isLast={isLast}
        draft={draftState}
        count={kind === "text" && <TextCount id={countId} value={draft.answer} />}
        status={status}
        onNext={submit}
        canFinish={() => requireAnswer() !== null}
      />
    </div>
  );
}
