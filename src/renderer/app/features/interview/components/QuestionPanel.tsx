import { useMutation } from "@tanstack/react-query";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { AnswerInput, Question } from "@shared/interview/interview.schema";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { saveDraft, sendAnswer } from "../api/interview.api";
import { CodeBlock, QuestionContent } from "./QuestionContent";
import { CodeEditor } from "./CodeEditor";
import { OptionList } from "./OptionList";
import { VoiceRecorder, type Recording } from "./VoiceRecorder";

const DRAFT_DELAY_MS = 400;

type QuestionPanelProps = {
  question: Question;
  questionNumber: number;
  isLast: boolean;
  isSending: boolean;
  initialDraft: string;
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
  isSending,
  initialDraft,
}: QuestionPanelProps) {
  const { t } = useTranslation("questions");
  const badge = useBadge(question);
  const [answer, setAnswer] = useState(initialDraft);
  const [recording, setRecording] = useState<Recording | null>(null);
  const [missing, setMissing] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const send = useMutation({ mutationKey: ["interview", "answer"], mutationFn: sendAnswer });
  const hasOptions = question.options.length > 0;

  useEffect(() => {
    const timer = setTimeout(() => void saveDraft(answer).catch(() => undefined), DRAFT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [answer]);

  const payload = (): AnswerInput | null => {
    if (question.kind === "voice") {
      return recording
        ? { kind: "audio", audio: recording.audio, mimeType: recording.mimeType }
        : null;
    }
    return answer.trim() ? { kind: "text", answer } : null;
  };

  const submit = () => {
    const input = payload();
    setMissing(!input);
    if (input) send.mutate(input);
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

  return (
    <section className="relative flex flex-col gap-6 rounded-xl border bg-card p-6">
      {busy && (
        <div className="absolute inset-0 z-10 flex items-center justify-center rounded-xl bg-card/70">
          <p className="flex items-center gap-2 font-medium" role="status">
            <LoaderCircle aria-hidden className="size-5 animate-spin" />
            {isLast ? t("shell.submittingFinal") : t("shell.generatingNext")}
          </p>
        </div>
      )}

      <div className="flex flex-col gap-3">
        <span className="self-start rounded-md bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
          {badge}
        </span>
        <div className="flex gap-3">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
            {questionNumber}
          </span>
          <QuestionContent source={question.text} className="min-w-0 flex-1 text-lg" />
        </div>
        {question.codeSnippet && <CodeBlock code={question.codeSnippet} />}
      </div>

      {hasOptions ? (
        <OptionList
          options={question.options}
          selected={answer}
          onSelect={setAnswer}
          label={badge}
        />
      ) : question.kind === "code" ? (
        <CodeEditor value={answer} onChange={setAnswer} questionNumber={questionNumber} />
      ) : question.kind === "voice" ? (
        <VoiceRecorder recording={recording} onRecorded={setRecording} />
      ) : (
        <div className="flex flex-col gap-2">
          <textarea
            value={answer}
            onChange={(event) => setAnswer(event.target.value)}
            onPaste={(event) => event.preventDefault()}
            onCopy={(event) => event.preventDefault()}
            onCut={(event) => event.preventDefault()}
            onContextMenu={(event) => event.preventDefault()}
            placeholder={t("typing.placeholder")}
            className="min-h-60 resize-none rounded-lg border bg-card px-4 py-3 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          />
          <p className="flex justify-between text-sm text-muted-foreground">
            <span>{t("typing.characters", { count: answer.length })}</span>
            <span>{t("typing.answerTip")}</span>
          </p>
        </div>
      )}

      {missing && <Alert>{t(missingKey)}</Alert>}
      {send.isError && (
        <Alert>
          {t("shell.submitFailed")}{" "}
          <button type="button" className="font-medium underline" onClick={submit}>
            {t("shell.retry")}
          </button>
        </Alert>
      )}

      <div className="flex items-center justify-between gap-4">
        <p className="text-xs text-muted-foreground">{t("shell.answersFinal")}</p>
        <Button disabled={busy} onClick={() => (isLast ? setIsConfirming(true) : submit())}>
          {busy
            ? t("shell.submitting")
            : isLast
              ? t("shell.submitInterview")
              : t("shell.nextQuestion")}
          <ArrowRight aria-hidden />
        </Button>
      </div>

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
    </section>
  );
}
