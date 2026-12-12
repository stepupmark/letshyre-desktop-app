import { Check, ChevronRight, Minus, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Scorecard } from "@shared/interview/interview.schema";
import { cn } from "@/lib/cn";
import { CodeBlock, QuestionContent } from "./question-content";

export type Breakdown = Scorecard["question_breakdown"][number];

export const isMarked = (q: Breakdown): boolean =>
  q.is_correct !== null && !["AUDIO", "VOICE", "TYPING", "TEXT"].includes(q.type.toUpperCase());

const isVoice = (q: Breakdown) => ["AUDIO", "VOICE"].includes(q.type.toUpperCase());
export const isAnswered = (q: Breakdown): boolean =>
  (isVoice(q) && q.audio_file_provided) || q.answer_provided.trim() !== "";

function ResultBadge({ q }: { q: Breakdown }) {
  const { t } = useTranslation("interview");
  if (!isAnswered(q)) {
    return (
      <span className="inline-flex shrink-0 items-center gap-1.5 text-sm text-muted-foreground">
        <Minus aria-hidden className="size-4" />
        {t("scoreCard.notAnswered")}
      </span>
    );
  }
  if (!isMarked(q))
    return (
      <span className="shrink-0 text-sm text-muted-foreground">
        {t("scoreCard.notMarked", { defaultValue: "Not marked" })}
      </span>
    );
  const Icon = q.is_correct ? Check : X;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 text-sm font-medium",
        q.is_correct ? "text-band-strong" : "text-band-low",
      )}
    >
      <Icon aria-hidden className="size-4" />
      {q.is_correct ? t("scoreCard.correct") : t("scoreCard.incorrect")}
    </span>
  );
}

export function QuestionRow({
  q,
  index,
  showCorrect,
}: {
  q: Breakdown;
  index: number;
  showCorrect: boolean;
}) {
  const { t } = useTranslation("interview");
  return (
    <li className="border-t first:border-t-0">
      <details className="group">
        <summary className="flex cursor-pointer list-none flex-wrap items-start gap-3 px-4 py-4 outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset [&::-webkit-details-marker]:hidden">
          <ChevronRight
            aria-hidden
            className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90"
          />
          <span className="w-6 shrink-0 text-sm text-muted-foreground tabular-nums">
            {q.question_number ?? index + 1}
          </span>
          <span className="min-w-0 flex-1 basis-40 font-medium wrap-anywhere">
            {q.question_text.replaceAll(/[`#*_]/g, "")}
          </span>
          <ResultBadge q={q} />
        </summary>
        <div className="flex flex-col gap-4 border-t bg-muted/30 p-4 sm:px-6">
          <QuestionContent source={q.question_text} className="wrap-anywhere" />
          {q.code_snippet && <CodeBlock code={q.code_snippet} />}
          {!isVoice(q) && (
            <div className="flex flex-col gap-1 text-sm">
              <span className="font-medium text-muted-foreground">{t("scoreCard.yourAnswer")}</span>
              <p className="wrap-anywhere whitespace-pre-wrap">
                {isAnswered(q) ? q.answer_provided : t("scoreCard.noAnswerProvided")}
              </p>
            </div>
          )}
          {q.correct_answer && !q.is_correct && showCorrect && (
            <div className="flex flex-col gap-1 text-sm">
              <span className="font-medium text-muted-foreground">
                {t("scoreCard.correctAnswer")}
              </span>
              <p className="wrap-anywhere whitespace-pre-wrap">{q.correct_answer}</p>
            </div>
          )}
        </div>
      </details>
    </li>
  );
}
