import { MessageSquareText } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Accordion } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { ReportQuestion } from "@/lib/score-report";
import { AnswerRow } from "./answer-row";
import { Chapter } from "./chapter";

type ScoreAnswersProps = {
  questions: ReportQuestion[];
  onlyIncorrect: boolean;
  onFilter: (onlyIncorrect: boolean) => void;
  renderAudio: (q: ReportQuestion) => ReactNode;
};

export function ScoreAnswers({
  questions,
  onlyIncorrect,
  onFilter,
  renderAudio,
}: ScoreAnswersProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<number[]>([]);
  const incorrect = questions.filter((q) => q.result === "incorrect");
  const shown = onlyIncorrect ? incorrect : questions;
  const allOpen = shown.every((q) => open.includes(q.number));
  const filters = [
    { value: "all", count: questions.length },
    { value: "incorrect", count: incorrect.length },
  ] as const;

  return (
    <Chapter
      id="answers"
      icon={MessageSquareText}
      title={t("scorecard.answers")}
      hint={t("scorecard.hint.answers")}
      action={
        shown.length > 0 && (
          <Button
            variant="ghost"
            onClick={() => setOpen(allOpen ? [] : shown.map((q) => q.number))}
          >
            {t(allOpen ? "scorecard.collapseAll" : "scorecard.expandAll")}
          </Button>
        )
      }
    >
      {incorrect.length > 0 && (
        <ToggleGroup
          aria-label={t("scorecard.filter.label")}
          value={[onlyIncorrect ? "incorrect" : "all"]}
          onValueChange={([value]: string[]) => {
            if (value) onFilter(value === "incorrect");
          }}
        >
          {filters.map(({ value, count }) => (
            <ToggleGroupItem
              key={value}
              value={value}
              className="h-9 rounded-full border border-border bg-card px-3.5 font-normal text-muted-foreground hover:bg-card hover:text-foreground aria-pressed:border-brand/40 aria-pressed:bg-brand-muted aria-pressed:text-brand-text"
            >
              {t(`scorecard.filter.${value}`)} <span className="font-figures">{count}</span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
      <p role="status" className="sr-only">
        {onlyIncorrect &&
          t("scorecard.filter.showing", { shown: shown.length, total: questions.length })}
      </p>
      {questions.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("scorecard.none")}</p>
      ) : (
        <Accordion
          multiple
          value={open}
          onValueChange={(value: number[]) => setOpen(value)}
          className="overflow-hidden rounded-xl border bg-card"
        >
          {shown.map((q) => (
            <AnswerRow key={q.number} q={q} audio={renderAudio(q)} />
          ))}
        </Accordion>
      )}
    </Chapter>
  );
}
