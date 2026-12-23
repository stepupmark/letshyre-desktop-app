import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Stage } from "@/components/stage";
import type { ReportQuestion, ScoreReport } from "@/lib/score-report";
import { AnswerStrip } from "./answer-strip";
import { ScoreAnswers, shownBy, type Filter } from "./score-answers";
import { ScoreHighlights } from "./score-highlights";
import { ScoreInsights } from "./score-insights";
import { ScoreNumber } from "./score-number";
import { ScoreRuler } from "./score-ruler";

type ScoreReportViewProps = {
  report: ScoreReport;
  animationId: string;
  header: ReactNode;
  renderAudio: (q: ReportQuestion) => ReactNode;
  notice?: ReactNode;
};

export function ScoreReportView({
  report,
  animationId,
  header,
  renderAudio,
  notice,
}: ScoreReportViewProps) {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<Filter>("all");
  const shown = shownBy(report.questions, filter);

  return (
    <div className="min-h-[calc(100dvh-var(--bar,0px))] bg-card">
      <Stage>
        <div className="mx-auto grid max-w-account gap-x-16 gap-y-8 overflow-x-clip px-4 pt-7 pb-8 sm:px-8 @4xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] @4xl:pt-9">
          <div className="flex min-w-0 flex-col gap-8">
            {header}
            {report.score === null ? (
              <p className="text-muted-foreground">{t("scorecard.notScored")}</p>
            ) : (
              <ScoreNumber score={Math.round(report.score)} animationId={animationId} />
            )}
          </div>
          <ScoreRuler
            score={report.score}
            sections={report.sections}
            metrics={report.metrics}
            animationId={animationId}
          />
        </div>
      </Stage>
      <AnswerStrip questions={report.questions} shown={shown} onShowAll={() => setFilter("all")} />
      <div className="mx-auto flex max-w-account flex-col gap-10 px-4 pt-9 pb-16 sm:px-8">
        {notice}
        <ScoreHighlights strength={report.strengths[0] ?? null} gap={report.improve[0] ?? null} />
        <ScoreAnswers
          questions={report.questions}
          filter={filter}
          onFilter={setFilter}
          renderAudio={renderAudio}
        />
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
