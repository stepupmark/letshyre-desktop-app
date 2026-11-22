import { useMutation } from "@tanstack/react-query";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  TEXT_ANSWER_MAX,
  type AnswerInput,
  type Question,
} from "@shared/interview/interview.schema";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/cn";
import { saveDraft, saveVoice, sendAnswer } from "../api/interview.api";
import { CodeBlock, QuestionContent } from "./QuestionContent";
import { CodeEditor } from "./CodeEditor";
import { guardedInputProps } from "../lib/guarded-input";
import { OptionList } from "./OptionList";
import { VoiceRecorder, type Recording } from "./VoiceRecorder";

const DRAFT_DELAY_MS = 400;
// The draft is saved once more as the last minute starts, whatever the candidate is doing.
const FINAL_MINUTE_MS = 60_000;

type QuestionPanelProps = {
  question: Question;
  questionNumber: number;
  isLast: boolean;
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

// One question and its answer. Main keeps the draft, so auto-submit can send it.
export function QuestionPanel({
  question,
  questionNumber,
  isLast,
  isSending,
  initialDraft,
  remainingMs,
  status,
}: QuestionPanelProps) {
  const { t } = useTranslation("questions");
  const { t: tDesktop } = useTranslation();
  const badge = useBadge(question);
  const headingRef = useRef<HTMLDivElement>(null);
  // A new question replaces the old one, focus included, so screen readers start on it.
  useEffect(() => {
    if (document.activeElement === document.body)
      headingRef.current?.focus({ preventScroll: true });
  }, []);
  const [answer, setAnswer] = useState(initialDraft);
  const [recording, setRecording] = useState<Recording | null>(null);
  const [missing, setMissing] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const send = useMutation({ mutationKey: ["interview", "answer"], mutationFn: sendAnswer });
  const hasOptions = question.options.length > 0;

  const latest = useRef(answer);
  // How the answer arrived: many small edits, or one large insert at machine pace.
  const [shownAt] = useState(() => performance.now());
  const typing = useRef({ edits: 0, largestInsert: 0, firstEditMs: null as number | null });

  const edit = (next: string) => {
    const stats = typing.current;
    stats.edits += 1;
    stats.largestInsert = Math.max(stats.largestInsert, next.length - answer.length);
    stats.firstEditMs ??= Math.round(performance.now() - shownAt);
    setAnswer(next);
  };

  const flushDraft = useCallback(() => {
    void saveDraft({ questionNumber, text: latest.current }).catch(() => undefined);
  }, [questionNumber]);

  useEffect(() => {
    latest.current = answer;
    const timer = setTimeout(flushDraft, DRAFT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [answer, flushDraft]);

  const finalMinuteIn = remainingMs - FINAL_MINUTE_MS;
  useEffect(() => {
    if (finalMinuteIn <= 0) return undefined;
    const timer = setTimeout(flushDraft, finalMinuteIn);
    return () => clearTimeout(timer);
  }, [finalMinuteIn, flushDraft]);

  // Main keeps the take too, so time running out before "Next" still sends it.
  const onRecorded = (take: Recording | null) => {
    setRecording(take);
    const kept = take ? { audio: take.audio, mimeType: take.mimeType } : null;
    void saveVoice({ questionNumber, take: kept }).catch(() => undefined);
  };

  const payload = (): AnswerInput | null => {
    if (question.kind === "voice") {
      return recording
        ? { kind: "audio", audio: recording.audio, mimeType: recording.mimeType }
        : null;
    }
    return answer.trim() ? { kind: "text", answer, typing: { ...typing.current } } : null;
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
    <div className="flex flex-1 flex-col gap-6">
      <section
        aria-busy={busy}
        inert={busy}
        className={cn("flex flex-col gap-6 transition-opacity", busy && "opacity-50")}
      >
        <div ref={headingRef} tabIndex={-1} className="flex flex-col gap-3 rounded-sm outline-none">
          <p className="text-sm text-muted-foreground">{badge}</p>
          <QuestionContent
            source={question.text}
            className="max-w-[70ch] text-xl leading-relaxed text-pretty"
          />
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
          <CodeEditor
            value={answer}
            onChange={edit}
            onBlur={flushDraft}
            questionNumber={questionNumber}
          />
        ) : question.kind === "voice" ? (
          <VoiceRecorder recording={recording} onRecorded={onRecorded} />
        ) : (
          <div className="flex flex-col gap-2">
            <textarea
              value={answer}
              onChange={(event) => edit(event.target.value)}
              onBlur={flushDraft}
              maxLength={TEXT_ANSWER_MAX}
              aria-label={badge}
              {...guardedInputProps}
              placeholder={t("typing.placeholder")}
              className="field-sizing-content max-h-[55vh] min-h-48 resize-none rounded-lg border border-input bg-card px-4 py-3 leading-relaxed focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none"
            />
            <p className="flex justify-between gap-4 text-sm text-muted-foreground">
              <span>{t("typing.answerTip")}</span>
              <span className="tabular-nums">
                {t("typing.characters", { count: answer.length, max: TEXT_ANSWER_MAX })}
              </span>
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
      </section>

      <footer className="sticky bottom-0 -mx-6 mt-auto flex items-center gap-6 border-t bg-background px-6 py-4">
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
        <p className="hidden text-sm text-muted-foreground lg:block">{t("shell.answersFinal")}</p>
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
          {!busy && <ArrowRight aria-hidden />}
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
