import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { SectionTitle } from "@/components/section-title";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { countResults, type AnswerResult, type ReportQuestion } from "@/lib/score-report";
import { AnswerCard } from "./answer-card";

export type Filter = "all" | AnswerResult;

const FILTERS: readonly Filter[] = ["all", "correct", "incorrect", "unmarked", "unanswered"];

export const shownBy = (questions: readonly ReportQuestion[], filter: Filter) =>
  questions.filter((q) => filter === "all" || q.result === filter);

type ScoreAnswersProps = {
  questions: ReportQuestion[];
  filter: Filter;
  onFilter: (filter: Filter) => void;
  renderAudio: (q: ReportQuestion) => ReactNode;
};

export function ScoreAnswers({ questions, filter, onFilter, renderAudio }: ScoreAnswersProps) {
  const { t } = useTranslation();
  const counts = countResults(questions);
  const countOf = (value: Filter) => (value === "all" ? questions.length : counts[value]);
  const shown = shownBy(questions, filter);

  return (
    <section aria-labelledby="answers" className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <SectionTitle id="answers">{t("scorecard.answers")}</SectionTitle>
          <p className="text-sm text-muted-foreground">{t("scorecard.answersHint")}</p>
        </div>
        {questions.length > 0 && (
          <ToggleGroup
            aria-label={t("scorecard.filter.label")}
            variant="outline"
            size="sm"
            value={[filter]}
            onValueChange={(value: string[]) => {
              const next = FILTERS.find((item) => item === value[0]);
              if (next) onFilter(next);
            }}
            className="flex-wrap bg-card"
          >
            {FILTERS.filter((value) => value === "all" || countOf(value) > 0).map((value) => (
              <ToggleGroupItem
                key={value}
                value={value}
                className="group min-h-8 gap-1.5 px-3 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
              >
                {t(`scorecard.filter.${value}`)}
                <span className="text-muted-foreground tabular-nums group-aria-pressed:text-primary-foreground">
                  {countOf(value)}
                </span>
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        )}
      </div>

      <p role="status" className="sr-only">
        {t("scorecard.filter.showing", { shown: shown.length, total: questions.length })}
      </p>

      {questions.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("scorecard.none")}</p>
      ) : shown.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-xl border bg-card p-6">
          <p className="text-sm">{t("scorecard.filter.empty")}</p>
          <Button variant="outline" size="sm" onClick={() => onFilter("all")}>
            {t("scorecard.filter.showAll")}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {shown.map((q) => (
            <AnswerCard key={q.number} q={q} audio={renderAudio(q)} />
          ))}
        </div>
      )}
      {counts.unmarked > 0 && (
        <p className="text-xs text-muted-foreground">{t("scorecard.notMarked")}</p>
      )}
    </section>
  );
}
