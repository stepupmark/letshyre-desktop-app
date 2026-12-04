import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { Scorecard } from "@shared/interview/interview.schema";
import type { EndReason } from "@shared/interview/termination";
import { ScoreScale } from "@/components/ui/score-scale";
import { Button } from "@/components/ui/button";
import { PageTitle } from "@/components/ui/page-title";
import { Reveal, RevealItem } from "@/components/ui/motion";
import { finishMutation } from "../mutations/interview.mutations";
import { List, Metrics, QuestionRow, isAnswered } from "./score-parts";
import { UploadStatus } from "./upload-status";

const ENDINGS = {
  completed: "completed",
  expired: "expired",
  terminated: "terminated",
  "auto-submitted": "autoSubmitted",
  pending: "pending",
} as const satisfies Record<EndReason, string>;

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
