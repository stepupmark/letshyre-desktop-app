import { useMutation } from "@tanstack/react-query";
import { CircleAlert, CircleCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Scorecard } from "@shared/interview/interview.schema";
import type { EndReason } from "@shared/interview/termination";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { finishInterview } from "../api/interview.api";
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
      <span className="rounded-full bg-muted px-3 py-1 text-xs font-bold">
        {t("scoreCard.notAnswered")}
      </span>
    );
  }
  const Icon = q.is_correct ? CircleCheck : CircleAlert;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold",
        q.is_correct ? "bg-primary/10 text-primary" : "bg-destructive-soft text-destructive",
      )}
    >
      <Icon aria-hidden className="size-3.5" />
      {q.is_correct ? t("scoreCard.correct") : t("scoreCard.incorrect")}
    </span>
  );
}

function List({ title, items }: { title: string; items: readonly string[] }) {
  if (items.length === 0) return null;
  return (
    <section className="flex flex-col gap-2 rounded-xl border bg-card p-5">
      <h2 className="font-semibold">{title}</h2>
      <ul className="list-disc space-y-1 ps-5 text-sm">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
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
  const finish = useMutation({ mutationKey: ["interview", "finish"], mutationFn: finishInterview });
  const ending = practice ? "practice" : ENDINGS[endReason ?? "completed"];
  const questions = scorecard?.question_breakdown ?? [];

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 p-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold">{t(`scoreCard.ending.${ending}.title`)}</h1>
          <p className="text-muted-foreground">{t(`scoreCard.ending.${ending}.subtitle`)}</p>
        </div>
        <Button disabled={finish.isPending} onClick={() => finish.mutate()}>
          {tDesktop("interviewWindow.leave")}
        </Button>
      </header>

      {!practice && <UploadStatus />}

      {scorecard && (
        <>
          <section className="flex flex-col gap-4 rounded-xl border bg-card p-5 sm:flex-row sm:items-center">
            <p className="text-4xl font-bold tabular-nums">
              {scorecard.overall_score === null ? "—" : `${Math.round(scorecard.overall_score)}%`}
            </p>
            <div>
              <h2 className="font-semibold">{t("scoreCard.overallPerformance")}</h2>
              <p className="text-sm text-muted-foreground">
                {t("scoreCard.overallPerformanceDesc")}
              </p>
            </div>
          </section>

          <section className="flex flex-col gap-3 rounded-xl border bg-card p-5">
            <h2 className="font-semibold">{t("scoreCard.communicationMetrics")}</h2>
            <dl className="grid gap-3 sm:grid-cols-5">
              {METRICS.map(([key, label]) => (
                <div key={key} className="flex flex-col gap-1">
                  <dt className="text-xs text-muted-foreground">{t(label)}</dt>
                  <dd className="font-semibold tabular-nums">
                    {scorecard.comm_metrics[key] === null
                      ? "—"
                      : `${Math.round(scorecard.comm_metrics[key] ?? 0)}%`}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <div className="grid gap-4 md:grid-cols-3">
            <List title={t("scoreCard.keyStrengths")} items={scorecard.strengths} />
            <List title={t("scoreCard.needsImprovement")} items={scorecard.areas_for_improvement} />
            <List title={t("scoreCard.recommendations")} items={scorecard.recommendations} />
          </div>

          {questions.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="font-semibold">
                {t("scoreCard.questionBreakdown")} ·{" "}
                {t("scoreCard.answeredCount", {
                  answered: questions.filter(isAnswered).length,
                  total: questions.length,
                })}
              </h2>
              {questions.map((q, index) => (
                <article
                  key={`${q.question_number ?? index}`}
                  className="flex flex-col gap-3 rounded-xl border bg-card p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <QuestionContent source={q.question_text} className="font-medium" />
                    <ResultBadge q={q} />
                  </div>
                  {q.code_snippet && <CodeBlock code={q.code_snippet} />}
                  {q.type.toUpperCase() !== "AUDIO" && (
                    <div className="flex flex-col gap-1 text-sm">
                      <span className="text-xs font-semibold text-muted-foreground">
                        {t("scoreCard.yourAnswer")}
                      </span>
                      <p className="whitespace-pre-wrap">
                        {isAnswered(q) ? q.answer_provided : t("scoreCard.noAnswerProvided")}
                      </p>
                    </div>
                  )}
                  {q.correct_answer &&
                    !q.is_correct &&
                    scorecard.show_correct_answers !== false && (
                      <div className="flex flex-col gap-1 text-sm">
                        <span className="text-xs font-semibold text-muted-foreground">
                          {t("scoreCard.correctAnswer")}
                        </span>
                        <p className="whitespace-pre-wrap">{q.correct_answer}</p>
                      </div>
                    )}
                </article>
              ))}
            </section>
          )}
        </>
      )}
    </div>
  );
}
