import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useEffect, useRef } from "react";
import type { Scorecard } from "@shared/interview/interview.schema";
import type { EndReason } from "@shared/interview/termination";
import { ScoreScale } from "@/components/score-scale";
import { Button } from "@/components/ui/button";
import { PageTitle } from "@/components/page-title";
import { finishMutation } from "../mutations/interview.mutations";
import { List, Metrics, QuestionRow, isAnswered, isMarked } from "./score-parts";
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
  cameraChecked: boolean;
  voiceChecked: boolean;
  pendingOnDisk: boolean | null;
  submissionRefused: boolean;
};

export function ScoreScreen({
  scorecard,
  endReason,
  practice,
  cameraChecked,
  voiceChecked,
  pendingOnDisk,
  submissionRefused,
}: ScoreScreenProps) {
  const { t } = useTranslation("interview");
  const { t: tDesktop } = useTranslation();
  const finish = useMutation(finishMutation());
  const heading = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (document.activeElement === document.body) heading.current?.focus();
  }, []);
  const pendingEnding = submissionRefused
    ? "refused"
    : pendingOnDisk === true
      ? "pending"
      : pendingOnDisk === false
        ? "temporary"
        : "saving";
  const ending = practice
    ? endReason === "completed"
      ? "practice"
      : "practiceEnded"
    : endReason === "pending"
      ? pendingEnding
      : ENDINGS[endReason ?? "completed"];
  const questions = scorecard?.question_breakdown ?? [];
  const overall = scorecard?.overall_score ?? null;

  if (!scorecard) {
    return (
      <div className="grid min-h-screen place-items-center px-4 sm:px-6">
        <div className="flex w-full max-w-md flex-col items-start gap-5 rounded-xl border border-t-4 border-t-primary bg-card p-8">
          <div ref={heading} tabIndex={-1} className="flex flex-col gap-2" aria-live="polite">
            <PageTitle size="notice">{t(`scoreCard.ending.${ending}.title`)}</PageTitle>
            <p className="text-pretty text-muted-foreground">
              {t(`scoreCard.ending.${ending}.subtitle`)}
            </p>
          </div>
          {practice ? (
            <section className="flex flex-col gap-2 border-t pt-4">
              <h2 className="font-semibold">{t("rehearsal.checklist")}</h2>
              <ul className="list-disc space-y-2 ps-5 text-sm text-muted-foreground">
                <li>{t(cameraChecked ? "rehearsal.cameraReady" : "rehearsal.cameraHelp")}</li>
                <li>{t(voiceChecked ? "rehearsal.voiceReady" : "rehearsal.voiceHelp")}</li>
              </ul>
            </section>
          ) : (
            <UploadStatus />
          )}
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
        <div ref={heading} tabIndex={-1} className="flex max-w-[60ch] flex-col gap-2">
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

      <section className="grid overflow-hidden rounded-2xl border bg-card shadow-sm md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4 bg-surface-tint p-5 sm:p-7">
          <div className="flex flex-col gap-1">
            <h2 className="font-semibold">{t("scoreCard.overallPerformance")}</h2>
            <p className="text-sm text-pretty text-muted-foreground">
              {t("scoreCard.overallPerformanceDesc")}
            </p>
          </div>
          {overall === null ? (
            <p className="text-sm text-muted-foreground">{tDesktop("scorecard.notScored")}</p>
          ) : (
            <ScoreScale score={Math.round(overall)} animationId="completion" />
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-4 p-5 sm:p-7">
          <h2 className="font-semibold">{t("scoreCard.communicationMetrics")}</h2>
          <Metrics metrics={scorecard.comm_metrics} />
        </div>
      </section>

      <div className="flex flex-col gap-6">
        <div className="grid gap-4 md:grid-cols-3">
          <List title={t("scoreCard.keyStrengths")} items={scorecard.strengths} />
          <List title={t("scoreCard.needsImprovement")} items={scorecard.areas_for_improvement} />
          <List title={t("scoreCard.recommendations")} items={scorecard.recommendations} />
        </div>

        {questions.length > 0 && (
          <section className="flex flex-col gap-3">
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
            {questions.some((q) => !isMarked(q)) && (
              <p className="text-xs text-muted-foreground">{tDesktop("scorecard.notMarked")}</p>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
