import { Check, ChevronRight, Minus, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Scorecard } from "@shared/interview/interview.schema";
import { Fill } from "@/components/motion";
import { cn } from "@/lib/cn";
import { CodeBlock, QuestionContent } from "./question-content";

const METRICS = [
  ["clarity", "scoreCard.metricClarity"],
  ["confidence", "scoreCard.metricConfidence"],
  ["relevance", "scoreCard.metricRelevance"],
  ["depth_of_thought", "scoreCard.metricDepthOfThought"],
  ["key_concept_coverage", "scoreCard.metricKeyConcepts"],
] as const;

export type Breakdown = Scorecard["question_breakdown"][number];

// Voice answers arrive as a recording, so their text is always empty.
// Spoken and written answers are scored, not marked right or wrong.
export const isMarked = (q: Breakdown): boolean =>
  !["AUDIO", "VOICE", "TYPING", "TEXT"].includes(q.type.toUpperCase());

export const isAnswered = (q: Breakdown): boolean =>
  q.type.toUpperCase() === "AUDIO" ? q.audio_file_provided : q.answer_provided.trim() !== "";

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
  if (!isMarked(q)) return null;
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

export function List({ title, items }: { title: string; items: readonly string[] }) {
  if (items.length === 0) return null;
  return (
    <section className="flex flex-col gap-3 rounded-xl border bg-card p-5">
      <h2 className="text-sm font-semibold">{title}</h2>
      <ul className="flex flex-col gap-2 text-sm text-pretty">
        {items.map((item, index) => (
          <li key={index} className="flex gap-2.5">
            <span aria-hidden className="mt-2 size-1 shrink-0 rounded-full bg-muted-foreground" />
            {item}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Metrics({ metrics }: { metrics: Scorecard["comm_metrics"] }) {
  const { t } = useTranslation("interview");
  return (
    <dl className="flex flex-col gap-3">
      {METRICS.map(([key, label], position) => {
        const value = metrics[key];
        const percent = value === null || value === undefined ? null : Math.round(value);
        return (
          <div key={key} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1.5">
            <dt className="text-sm">{t(label)}</dt>
            <dd className="text-sm font-semibold tabular-nums">
              {percent === null ? "—" : `${percent}%`}
            </dd>
            <dd aria-hidden className="col-span-2">
              <Fill
                amount={(percent ?? 0) / 100}
                delay={0.5 + position * 0.06}
                className="h-1.5 rounded-full bg-muted"
                fillClassName="bg-primary"
              />
            </dd>
          </div>
        );
      })}
    </dl>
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
        <summary className="flex cursor-pointer list-none items-start gap-3 px-5 py-4 outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset [&::-webkit-details-marker]:hidden">
          <ChevronRight
            aria-hidden
            className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90"
          />
          <span className="w-6 shrink-0 text-sm text-muted-foreground tabular-nums">
            {q.question_number ?? index + 1}
          </span>
          <QuestionContent source={q.question_text} className="min-w-0 flex-1 font-medium" />
          <ResultBadge q={q} />
        </summary>
        <div className="flex flex-col gap-4 border-t bg-muted/30 py-4 ps-17 pe-5">
          {q.code_snippet && <CodeBlock code={q.code_snippet} />}
          {q.type.toUpperCase() !== "AUDIO" && (
            <div className="flex flex-col gap-1 text-sm">
              <span className="font-medium text-muted-foreground">{t("scoreCard.yourAnswer")}</span>
              <p className="whitespace-pre-wrap">
                {isAnswered(q) ? q.answer_provided : t("scoreCard.noAnswerProvided")}
              </p>
            </div>
          )}
          {q.correct_answer && !q.is_correct && showCorrect && (
            <div className="flex flex-col gap-1 text-sm">
              <span className="font-medium text-muted-foreground">
                {t("scoreCard.correctAnswer")}
              </span>
              <p className="whitespace-pre-wrap">{q.correct_answer}</p>
            </div>
          )}
        </div>
      </details>
    </li>
  );
}
