import { AudioLines, ChartColumn, ListChecks } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { METRIC_KEYS } from "@shared/scorecard/scorecard.schema";
import { useFirstTime } from "@/components/motion";
import type { ReportQuestion, ScoreReport } from "@/lib/score-report";
import { Chapter } from "./chapter";
import { ScoreAnswers } from "./score-answers";
import { ScoreInsights } from "./score-insights";
import { CommunicationMeters, SectionTiles } from "./score-meters";
import { ScoreSummary } from "./score-summary";

type ScoreReportViewProps = {
  report: ScoreReport;
  animationId: string;
  avatar?: ReactNode;
  header: ReactNode;
  back?: ReactNode;
  notice?: ReactNode;
  renderAudio: (q: ReportQuestion) => ReactNode;
};

export function ScoreReportView({
  report,
  animationId,
  avatar,
  header,
  back,
  notice,
  renderAudio,
}: ScoreReportViewProps) {
  const { t } = useTranslation();
  const play = useFirstTime(`bars:${animationId}`);
  const [onlyIncorrect, setOnlyIncorrect] = useState(false);
  const hasIncorrect = report.questions.some((q) => q.result === "incorrect");
  const hasInsights = [report.strengths, report.improve, report.recommendations].some(
    (items) => items.length > 0,
  );

  const seeIncorrect = () => {
    setOnlyIncorrect(true);
    const heading = document.getElementById("answers");
    heading?.scrollIntoView();
    heading?.focus({ preventScroll: true });
  };

  return (
    <div className="mx-auto flex max-w-account flex-col gap-10 px-4 pt-9 pb-16 sm:px-8 short:gap-7 short:pt-4 short:pb-8">
      <div className="flex flex-col gap-4 short:gap-3">
        {back}
        <ScoreSummary
          report={report}
          animationId={animationId}
          avatar={avatar}
          header={header}
          onSeeIncorrect={hasIncorrect ? seeIncorrect : undefined}
        />
        {notice}
      </div>
      <div className="grid gap-x-8 gap-y-10 empty:hidden md:auto-cols-fr md:grid-flow-col">
        {METRIC_KEYS.some((key) => report.metrics[key] != null) && (
          <Chapter
            id="communication"
            icon={AudioLines}
            title={t("scorecard.communication")}
            hint={t("scorecard.hint.communication")}
          >
            <CommunicationMeters metrics={report.metrics} play={play} />
          </Chapter>
        )}
        {report.sections.length > 0 && (
          <Chapter
            id="types"
            icon={ChartColumn}
            title={t("scorecard.types")}
            hint={t("scorecard.hint.types")}
          >
            <SectionTiles sections={report.sections} play={play} />
          </Chapter>
        )}
      </div>
      {hasInsights && (
        <Chapter
          id="insights"
          icon={ListChecks}
          title={t("scorecard.insights")}
          hint={t("scorecard.hint.insights")}
        >
          <ScoreInsights report={report} />
        </Chapter>
      )}
      <ScoreAnswers
        questions={report.questions}
        onlyIncorrect={onlyIncorrect}
        onFilter={setOnlyIncorrect}
        renderAudio={renderAudio}
      />
    </div>
  );
}
