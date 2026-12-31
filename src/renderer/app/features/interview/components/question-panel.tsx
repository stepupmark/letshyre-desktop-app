import { useMutation } from "@tanstack/react-query";
import { ChevronsDownUp, ChevronsUpDown } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { AnswerInput, Question } from "@shared/interview/interview.schema";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { finishVoice, saveVoice } from "../services/interview.service";
import { answerMutation } from "../mutations/interview.mutations";
import { useAnswerDraft } from "../hooks/use-answer-draft";
import type { Recording } from "../hooks/use-answer-recorder";
import { useSlow } from "../hooks/use-slow";
import { MISSING_ANSWER, QUESTION_TYPE, answerKindOf, questionTypeOf } from "../lib/answer-kind";
import { WORD_LIMIT, wordsOver } from "../lib/word-limit";
import { AnswerField } from "./answer-field";
import { CodeBlock, QuestionContent } from "@/components/question-content";
import { QuestionAlerts } from "./question-alerts";
import { QuestionFooter, type DraftState } from "./question-footer";
import { QuestionSkeleton } from "./question-skeleton";
import { SignInAgain } from "./sign-in-again";

const SHORT_QUESTION = 240;
const SKELETON_AFTER_MS = 1000;

type QuestionPanelProps = {
  question: Question;
  questionNumber: number;
  isLast: boolean;
  practice: boolean;
  // Offline: hidden but kept, so the answer and a take in progress survive.
  paused: boolean;
  onPracticeVoice: () => void;
  isSending: boolean;
  signInNeeded: boolean;
  initialDraft: string;
  remainingMs: number;
  status: ReactNode;
  onLeave: () => void;
};

export function QuestionPanel({
  question,
  questionNumber,
  isLast,
  practice,
  paused,
  onPracticeVoice,
  isSending,
  signInNeeded,
  initialDraft,
  remainingMs,
  status,
  onLeave,
}: QuestionPanelProps) {
  const { t } = useTranslation("questions");
  const label = t(QUESTION_TYPE[questionTypeOf(question)]);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const answerRef = useRef<HTMLDivElement>(null);
  const missingId = useId();
  const [questionHidden, setQuestionHidden] = useState(false);
  useEffect(() => {
    if (!paused && document.activeElement === document.body) headingRef.current?.focus();
  }, [paused]);
  const draft = useAnswerDraft(questionNumber, initialDraft, remainingMs);
  const [recording, setRecording] = useState<Recording | null>(null);
  const [failedRecording, setFailedRecording] = useState<Recording | null>(null);
  const [taking, setTaking] = useState(false);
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

  const onClosed = (closed: Pick<Recording, "audio" | "mimeType"> | null) => {
    if (practice) return;
    const take = closed && { audio: closed.audio, mimeType: closed.mimeType };
    void finishVoice({ questionNumber, take }).catch(() => undefined);
  };

  const tooLong = kind === "text" && wordsOver(draft.answer) > 0;

  const payload = (): AnswerInput | null => {
    if (kind === "voice") {
      return recording && !taking
        ? {
            kind: "audio",
            audio: recording.audio,
            mimeType: recording.mimeType,
            quiet: recording.quiet,
          }
        : null;
    }
    const { answer } = draft;
    return answer.trim() && !tooLong ? { kind: "text", answer, typing: draft.stats() } : null;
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

  const skip = () => send.mutate({ kind: "skip" });
  const resend = () => (send.variables?.kind === "skip" && !recording ? skip() : submit());

  const busy = isSending || send.isPending;
  const showSkeleton = useSlow(busy && !isLast, SKELETON_AFTER_MS);
  const showMissing = missing && !tooLong && payload() === null;
  const errorId = showMissing ? missingId : undefined;
  const draftState: DraftState =
    kind === "voice" || draft.saveFailed || !draft.answer.trim()
      ? "none"
      : draft.saved
        ? "saved"
        : "saving";

  return (
    <div data-question={kind} className={cn("min-h-0 flex-1 flex-col", paused ? "hidden" : "flex")}>
      {showSkeleton && <QuestionSkeleton />}
      <section
        aria-busy={busy}
        inert={busy}
        hidden={showSkeleton}
        className="flex min-h-0 w-full flex-1 flex-col gap-8 pb-8 in-data-[question=code]:gap-0 in-data-[question=code]:pb-0 short:gap-6 short:pb-6"
      >
        <div
          className={cn(
            "mx-auto flex w-full max-w-interview flex-col gap-3 px-5 pt-1.5 sm:px-8 lg:px-12",
            kind === "code" && "pb-5 md:not-cramped:max-h-[45%] md:not-cramped:overflow-y-auto",
          )}
          hidden={questionHidden}
        >
          <h2 ref={headingRef} tabIndex={-1} className="sr-only">
            {label}
          </h2>
          <QuestionContent
            source={question.text}
            className={cn(
              "max-w-200 wrap-anywhere",
              kind === "code"
                ? "text-reading font-medium short:text-base"
                : question.text.length <= SHORT_QUESTION
                  ? "text-heading font-medium"
                  : "text-reading",
            )}
          />
          {kind === "text" && (
            <p className="text-sm text-muted-foreground">
              {t("typing.guide", { max: WORD_LIMIT })}
            </p>
          )}
          {question.codeSnippet && (
            <div className="mt-1">
              <CodeBlock code={question.codeSnippet} />
            </div>
          )}
        </div>

        <div
          ref={answerRef}
          className={cn(
            "flex min-w-0 flex-col gap-4",
            kind === "code"
              ? "min-h-0 flex-1"
              : "mx-auto w-full max-w-interview px-5 sm:px-8 lg:px-12",
          )}
        >
          <AnswerField
            kind={kind}
            question={question}
            questionNumber={questionNumber}
            label={label}
            draft={draft}
            recording={recording}
            onRecorded={onRecorded}
            onPartial={onPartial}
            onClosed={onClosed}
            onTaking={setTaking}
            remainingMs={remainingMs}
            practice={practice}
            paused={paused}
            isLast={isLast}
            onSkip={skip}
            errorId={errorId}
            editorAction={
              <Button
                variant="ghost"
                aria-expanded={!questionHidden}
                className="font-normal text-muted-foreground aria-expanded:not-hover:bg-transparent"
                onClick={() => setQuestionHidden(!questionHidden)}
              >
                {questionHidden ? <ChevronsUpDown aria-hidden /> : <ChevronsDownUp aria-hidden />}
                {t(questionHidden ? "code.showQuestion" : "code.hideQuestion")}
              </Button>
            }
          />
          <div
            className={cn(
              "empty:hidden has-[>:empty]:hidden",
              kind === "code" && "mx-auto w-full max-w-interview px-5 pb-4 sm:px-8 lg:px-12",
            )}
          >
            <QuestionAlerts
              missingId={missingId}
              missing={showMissing && t(taking ? "voice.finishFirst" : MISSING_ANSWER[kind])}
              sendFailed={send.isError}
              draftFailed={Boolean(failedRecording) || draft.saveFailed}
              onResend={resend}
              onResave={() =>
                failedRecording ? void keepRecording(failedRecording) : draft.flushDraft()
              }
            />
          </div>
        </div>
      </section>

      <QuestionFooter
        busy={busy}
        paused={paused}
        isLast={isLast}
        draft={draftState}
        status={status}
        onLeave={onLeave}
        onNext={submit}
        canFinish={() => requireAnswer() !== null}
      />
      <SignInAgain open={signInNeeded} onSignedIn={resend} onLeave={onLeave} />
    </div>
  );
}
