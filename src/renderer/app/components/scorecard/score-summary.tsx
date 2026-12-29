import { ArrowDown, Check, ScanEye, Search } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Panel } from "@/components/panel";
import { Button } from "@/components/ui/button";
import type { ScoreReport } from "@/lib/score-report";
import { SubHeading } from "./chapter";
import { HowScored } from "./how-scored";
import { ScoreRing } from "./score-ring";

type ScoreSummaryProps = {
  report: ScoreReport;
  animationId: string;
  avatar?: ReactNode;
  header: ReactNode;
  onSeeIncorrect?: (() => void) | undefined;
};

export function ScoreSummary({
  report,
  animationId,
  avatar,
  header,
  onSeeIncorrect,
}: ScoreSummaryProps) {
  const { t } = useTranslation();
  const [strength] = report.strengths;
  const [gap] = report.improve;
  const answered = report.questions.filter((q) => q.result !== "unanswered").length;

  return (
    <Panel className="flex flex-col gap-7 p-7 short:gap-5 short:p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-6">
        <div className="flex min-w-0 flex-1 basis-80 items-center gap-4">
          {avatar}
          <div className="min-w-0">{header}</div>
        </div>
        <div className="flex items-center gap-5">
          <ScoreRing score={report.score} animationId={animationId} />
          <div className="flex flex-col items-start gap-1">
            {report.score === null && <p className="text-sm">{t("scorecard.notScored")}</p>}
            <p className="text-note text-muted-foreground">
              {t("scorecard.basedOn", { count: answered })}
            </p>
            {report.sections.length > 0 && <HowScored sections={report.sections} />}
          </div>
        </div>
      </div>
      {(strength || gap) && (
        <div className="flex flex-col gap-3 border-t pt-6 short:pt-5">
          <SubHeading as="h2" icon={ScanEye}>
            {t("scorecard.glance")}
          </SubHeading>
          <dl className="grid gap-6 text-sm sm:auto-cols-fr sm:grid-flow-col">
            {strength && (
              <div>
                <dt className="flex items-center gap-2 text-note font-medium text-muted-foreground">
                  <Check aria-hidden className="size-4 shrink-0 text-success" />
                  {t("scorecard.strength")}
                </dt>
                <dd className="mt-2">{strength}</dd>
              </div>
            )}
            {gap && (
              <div>
                <dt className="flex items-center gap-2 text-note font-medium text-muted-foreground">
                  <Search aria-hidden className="size-4 shrink-0 text-warning" />
                  {t("scorecard.workOn")}
                </dt>
                <dd className="mt-2">
                  <p>{gap}</p>
                  {onSeeIncorrect && (
                    <Button
                      variant="link"
                      className="mt-1 px-0 text-brand-text"
                      onClick={onSeeIncorrect}
                    >
                      {t("scorecard.seeIncorrect")}
                      <ArrowDown aria-hidden />
                    </Button>
                  )}
                </dd>
              </div>
            )}
          </dl>
        </div>
      )}
    </Panel>
  );
}
