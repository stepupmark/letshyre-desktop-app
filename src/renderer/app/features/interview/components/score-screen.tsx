import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { SectionTitle } from "@/components/section-title";
import { useEffect, useRef } from "react";
import type { Scorecard } from "@shared/interview/interview.schema";
import type { EndReason } from "@shared/interview/termination";
import { ScoreInsights, ScoreMetrics, ScoreSummary, hasMetrics } from "@/components/scorecard";
import { Button } from "@/components/ui/button";
import { PageTitle } from "@/components/page-title";
import { finishMutation } from "../mutations/interview.mutations";
import { QuestionRow, isAnswered, isMarked } from "./score-parts";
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

  if (!scorecard) {
    return (
      <div className="grid min-h-screen place-items-center px-4 sm:px-6">
        <div className="flex w-full max-w-md flex-col items-start gap-5 rounded-xl border bg-card p-8">
          <div ref={heading} tabIndex={-1} className="flex flex-col gap-2" aria-live="polite">
            <PageTitle size="notice">{t(`scoreCard.ending.${ending}.title`)}</PageTitle>
            <p className="text-pretty text-muted-foreground">
              {t(`scoreCard.ending.${ending}.subtitle`)}
            </p>
          </div>
          {practice ? (
            <section className="flex flex-col gap-2 border-t pt-4">
              <SectionTitle size="label">{t("rehearsal.checklist")}</SectionTitle>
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
    <div className="mx-auto flex max-w-interview flex-col gap-10 px-6 py-10">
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

      <ScoreSummary
        score={scorecard.overall_score}
        strength={scorecard.strengths[0] ?? null}
        gap={scorecard.areas_for_improvement[0] ?? null}
        animationId="completion"
      />

      {hasMetrics(scorecard.comm_metrics) && <ScoreMetrics metrics={scorecard.comm_metrics} />}

      <ScoreInsights
        groups={[
          {
            title: tDesktop("scorecard.strengths"),
            items: scorecard.strengths.slice(1),
            tone: "strength",
          },
          {
            title: tDesktop("scorecard.improve"),
            items: scorecard.areas_for_improvement.slice(1),
            tone: "gap",
          },
          {
            title: t("scoreCard.recommendations"),
            items: scorecard.recommendations,
            tone: "plain",
          },
        ]}
      />

      {questions.length > 0 && (
        <section aria-labelledby="answers" className="flex flex-col gap-5 border-t pt-10">
          <div className="flex flex-col gap-1">
            <SectionTitle id="answers">{tDesktop("scorecard.answers")}</SectionTitle>
            <p className="text-sm text-muted-foreground tabular-nums">
              {t("scoreCard.answeredCount", {
                answered: questions.filter(isAnswered).length,
                total: questions.length,
              })}
            </p>
          </div>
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
  );
}
