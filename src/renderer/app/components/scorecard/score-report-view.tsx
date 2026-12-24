import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { METRIC_KEYS } from "@shared/scorecard/scorecard.schema";
import { useFirstTime } from "@/components/motion";
import { Panel } from "@/components/panel";
import type { ReportQuestion, ScoreReport } from "@/lib/score-report";
import { ScoreAnswers } from "./score-answers";
import { ScoreBars } from "./score-bars";
import { ScoreInsights } from "./score-insights";
import { ScoreRing } from "./score-ring";

// Spoken and written answers are scored, not marked right or wrong.
const isMarked = (key: ScoreReport["sections"][number]["key"]) =>
  key !== "audio" && key !== "typing";

const rounded = (score: number | null | undefined) => (score == null ? null : Math.round(score));

type ScoreReportViewProps = {
  report: ScoreReport;
  animationId: string;
  // Beside the ring: the title, the date and what to do next.
  header: ReactNode;
  back?: ReactNode;
  notice?: ReactNode;
  renderAudio: (q: ReportQuestion) => ReactNode;
};

export function ScoreReportView({
  report,
  animationId,
  header,
  back,
  notice,
  renderAudio,
}: ScoreReportViewProps) {
  const { t } = useTranslation();
  const play = useFirstTime(`bars:${animationId}`);
  const highlights = [
    { label: t("scorecard.strength"), text: report.strengths[0] },
    { label: t("scorecard.workOn"), text: report.improve[0] },
  ].filter((item) => item.text);

  return (
    <div className="mx-auto flex max-w-account flex-col gap-4 px-4 pt-9 pb-16 sm:px-8 short:gap-3 short:pt-4 short:pb-8">
      {back}
      <Panel className="flex flex-wrap items-center gap-x-10 gap-y-6 px-8 py-7.5 short:px-6 short:py-5">
        <div className="flex min-w-0 flex-1 basis-96 items-center gap-7.5">
          <ScoreRing score={report.score} animationId={animationId} />
          <div className="min-w-0">
            {header}
            {report.score === null && (
              <p className="mt-2 text-sm text-muted-foreground">{t("scorecard.notScored")}</p>
            )}
          </div>
        </div>
        {highlights.length > 0 && (
          <dl className="flex min-w-0 flex-1 basis-88 divide-x text-sm">
            {highlights.map(({ label, text }) => (
              <div key={label} className="min-w-0 flex-1 px-5 last:pe-0 max-md:first:ps-0">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="mt-1 font-medium wrap-anywhere">{text}</dd>
              </div>
            ))}
          </dl>
        )}
      </Panel>
      {notice}
      <div className="grid gap-4 empty:hidden md:grid-cols-2 short:gap-3">
        {METRIC_KEYS.some((key) => report.metrics[key] != null) && (
          <ScoreBars
            title={t("scorecard.communication")}
            play={play}
            parts={METRIC_KEYS.map((key) => ({
              key,
              label: t(`scorecard.metrics.${key}`),
              score: rounded(report.metrics[key]),
            }))}
          />
        )}
        {report.sections.length > 0 && (
          <ScoreBars
            title={t("scorecard.types")}
            play={play}
            parts={report.sections.map((section) => ({
              key: section.key,
              label: t(`scorecard.section.${section.key}`),
              score: rounded(section.score),
              note: isMarked(section.key)
                ? t("scorecard.correctOf", { correct: section.correct, count: section.count })
                : null,
            }))}
          />
        )}
      </div>
      <ScoreAnswers questions={report.questions} renderAudio={renderAudio} />
      <ScoreInsights
        groups={[
          { title: t("scorecard.strengths"), items: report.strengths.slice(1) },
          { title: t("scorecard.improve"), items: report.improve.slice(1) },
          { title: t("scorecard.recommendations"), items: report.recommendations },
        ]}
      />
    </div>
  );
}
