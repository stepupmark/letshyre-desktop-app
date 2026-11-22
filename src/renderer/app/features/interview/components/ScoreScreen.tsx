import { useMutation } from "@tanstack/react-query";
import { Check, ChevronRight, Minus, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Scorecard } from "@shared/interview/interview.schema";
import type { EndReason } from "@shared/interview/termination";
import { ScoreScale } from "@/components/ui/score-scale";
import { Button } from "@/components/ui/button";
import { PageTitle } from "@/components/ui/page-title";
import { Fill, Reveal, RevealItem } from "@/components/ui/motion";
import { cn } from "@/lib/cn";
import { finishMutation } from "../api/interview.queries";
import { CodeBlock, QuestionContent } from "./QuestionContent";
import { UploadStatus } from "./UploadStatus";

const ENDINGS = {
  completed: "completed",
  expired: "expired",
  terminated: "terminated",
  "auto-submitted": "autoSubmitted",
  pending: "pending",
} as const satisfies Record<EndReason, string>;

const METRICS = [
  ["clarity", "scoreCard.metricClarity"],
  ["confidence", "scoreCard.metricConfidence"],
  ["relevance", "scoreCard.metricRelevance"],
  ["depth_of_thought", "scoreCard.metricDepthOfThought"],
  ["key_concept_coverage", "scoreCard.metricKeyConcepts"],
] as const;

type Breakdown = Scorecard["question_breakdown"][number];

// Voice answers arrive as a recording, so their text is always empty.
const isAnswered = (q: Breakdown): boolean =>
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

function List({ title, items }: { title: string; items: readonly string[] }) {
  if (items.length === 0) return null;
  return (
    <section className="flex flex-col gap-3 rounded-xl border bg-card p-5">
      <h2 className="text-sm font-semibold">{title}</h2>
      <ul className="flex flex-col gap-2 text-sm text-pretty">
        {items.map((item) => (
          <li key={item} className="flex gap-2.5">
            <span aria-hidden className="mt-2 size-1 shrink-0 rounded-full bg-muted-foreground" />
            {item}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Metrics({ metrics }: { metrics: Scorecard["comm_metrics"] }) {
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

function QuestionRow({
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

type ScoreScreenProps = {
  scorecard: Scorecard | null;
  endReason: EndReason | null;
  practice: boolean;
};

export function ScoreScreen({ scorecard, endReason, practice }: ScoreScreenProps) {
  const { t } = useTranslation("interview");
  const { t: tDesktop } = useTranslation();
  const finish = useMutation(finishMutation());
  const ending = practice ? "practice" : ENDINGS[endReason ?? "completed"];
  const questions = scorecard?.question_breakdown ?? [];
  const overall = scorecard?.overall_score ?? null;

  // Practice and pending results have no score card, so they end on a short notice.
  if (!scorecard) {
    return (
      <div className="grid min-h-screen place-items-center px-6">
        <div className="flex w-full max-w-md flex-col items-start gap-5 rounded-xl border bg-card p-8">
          <div className="flex flex-col gap-2">
            <PageTitle size="notice">{t(`scoreCard.ending.${ending}.title`)}</PageTitle>
            <p className="text-pretty text-muted-foreground">
              {t(`scoreCard.ending.${ending}.subtitle`)}
            </p>
          </div>
          {!practice && <UploadStatus />}
          <Button disabled={finish.isPending} onClick={() => finish.mutate()}>
            {tDesktop("interviewWindow.leave")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 px-6 py-10">
      <header className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
        <div className="flex max-w-[60ch] flex-col gap-2">
          <PageTitle size="page">{t(`scoreCard.ending.${ending}.title`)}</PageTitle>
          <p className="text-pretty text-muted-foreground">
            {t(`scoreCard.ending.${ending}.subtitle`)}
          </p>
        </div>
        <Button size="lg" disabled={finish.isPending} onClick={() => finish.mutate()}>
          {tDesktop("interviewWindow.leave")}
        </Button>
      </header>

      {!practice && <UploadStatus />}

      {scorecard && (
        <>
          <section className="grid gap-8 rounded-xl border bg-card p-6 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <h2 className="font-semibold">{t("scoreCard.overallPerformance")}</h2>
                <p className="text-sm text-pretty text-muted-foreground">
                  {t("scoreCard.overallPerformanceDesc")}
                </p>
              </div>
              {overall === null ? (
                <p className="text-4xl font-semibold">—</p>
              ) : (
                <ScoreScale score={Math.round(overall)} />
              )}
            </div>
            <div className="flex flex-col gap-4">
              <h2 className="font-semibold">{t("scoreCard.communicationMetrics")}</h2>
              <Metrics metrics={scorecard.comm_metrics} />
            </div>
          </section>

          <Reveal id="score-details" each={0.08} wait={0.9} className="flex flex-col gap-6">
            <RevealItem className="grid gap-4 md:grid-cols-3">
              <List title={t("scoreCard.keyStrengths")} items={scorecard.strengths} />
              <List
                title={t("scoreCard.needsImprovement")}
                items={scorecard.areas_for_improvement}
              />
              <List title={t("scoreCard.recommendations")} items={scorecard.recommendations} />
            </RevealItem>

            {questions.length > 0 && (
              <RevealItem as="section" className="flex flex-col gap-3">
                <h2 className="flex items-baseline gap-2 font-semibold">
                  {t("scoreCard.questionBreakdown")}
                  <span className="text-sm font-normal text-muted-foreground tabular-nums">
                    {t("scoreCard.answeredCount", {
                      answered: questions.filter(isAnswered).length,
                      total: questions.length,
                    })}
                  </span>
                </h2>
                <ul className="flex flex-col overflow-hidden rounded-xl border bg-card">
                  {questions.map((q, index) => (
                    <QuestionRow
                      key={`${q.question_number ?? index}`}
                      q={q}
                      index={index}
                      showCorrect={scorecard.show_correct_answers === true}
                    />
                  ))}
                </ul>
              </RevealItem>
            )}
          </Reveal>
        </>
      )}
    </div>
  );
}
