import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Panel, PanelHeader } from "@/components/panel";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { countResults, type AnswerResult, type ReportQuestion } from "@/lib/score-report";
import { AnswerRow } from "./answer-row";

type Filter = "all" | AnswerResult;

const FILTERS: readonly Filter[] = ["all", "correct", "incorrect", "unmarked", "unanswered"];

type ScoreAnswersProps = {
  questions: ReportQuestion[];
  renderAudio: (q: ReportQuestion) => ReactNode;
};

export function ScoreAnswers({ questions, renderAudio }: ScoreAnswersProps) {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<Filter>("all");
  const counts = countResults(questions);
  const countOf = (value: Filter) => (value === "all" ? questions.length : counts[value]);
  const shown = questions.filter((q) => filter === "all" || q.result === filter);

  return (
    <Panel aria-labelledby="answers">
      <PanelHeader titleId="answers" title={t("scorecard.answers")}>
        {questions.length > 0 && (
          <ToggleGroup
            aria-label={t("scorecard.filter.label")}
            value={[filter]}
            onValueChange={(value: string[]) => {
              const next = FILTERS.find((item) => item === value[0]);
              if (next) setFilter(next);
            }}
            className="flex-wrap gap-1 rounded-lg bg-muted p-1"
          >
            {FILTERS.filter((value) => value === "all" || countOf(value) > 0).map((value) => (
              <ToggleGroupItem
                key={value}
                value={value}
                className="h-7 rounded-md border border-transparent px-3 text-note font-normal text-muted-foreground hover:text-foreground aria-pressed:border-border aria-pressed:bg-card aria-pressed:font-medium aria-pressed:text-foreground"
              >
                {t(`scorecard.filter.${value}`)}{" "}
                <span className="font-figures">{countOf(value)}</span>
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        )}
      </PanelHeader>

      <p role="status" className="sr-only">
        {t("scorecard.filter.showing", { shown: shown.length, total: questions.length })}
      </p>

      {questions.length === 0 ? (
        <p className="p-6 text-sm text-muted-foreground">{t("scorecard.none")}</p>
      ) : (
        <ul>
          {shown.map((q, index) => (
            <AnswerRow
              key={`${filter}-${q.number}`}
              q={q}
              audio={renderAudio(q)}
              defaultOpen={index === 0}
            />
          ))}
        </ul>
      )}
      {counts.unmarked > 0 && (
        <p className="border-t px-6 py-3.5 text-sm text-muted-foreground">
          {t("scorecard.notMarked")}
        </p>
      )}
    </Panel>
  );
}
