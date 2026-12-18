import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { ReportQuestion, ScoreReport } from "@/lib/score-report";
import { ScoreAnswers, shownBy, type Filter } from "./score-answers";
import { ScoreHighlights } from "./score-highlights";
import { ScoreInsights } from "./score-insights";
import { ScoreMetrics, hasMetrics } from "./score-metrics";
import { ScoreRail } from "./score-rail";

type ScoreReportViewProps = {
  report: ScoreReport;
  animationId: string;
  renderAudio: (q: ReportQuestion) => ReactNode;
  notice?: ReactNode;
  children?: ReactNode;
};

export function ScoreReportView({
  report,
  animationId,
  renderAudio,
  notice,
  children,
}: ScoreReportViewProps) {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<Filter>("all");
  const shown = shownBy(report.questions, filter);

  return (
    <div className="grid gap-8 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <ScoreRail
        score={report.score}
        questions={report.questions}
        shown={shown}
        animationId={animationId}
      />
      <div className="flex min-w-0 flex-col gap-10">
        {notice}
        <ScoreHighlights strength={report.strengths[0] ?? null} gap={report.improve[0] ?? null} />
        <ScoreAnswers
          questions={report.questions}
          filter={filter}
          onFilter={setFilter}
          renderAudio={renderAudio}
        />
        {children}
        {hasMetrics(report.metrics) && <ScoreMetrics metrics={report.metrics} />}
        <ScoreInsights
          groups={[
            { title: t("scorecard.strengths"), items: report.strengths.slice(1), tone: "strength" },
            { title: t("scorecard.improve"), items: report.improve.slice(1), tone: "gap" },
            {
              title: t("scorecard.recommendations"),
              items: report.recommendations,
              tone: "plain",
            },
          ]}
        />
      </div>
    </div>
  );
}
