import { useReducedMotion } from "motion/react";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import type { ReportQuestion } from "@/lib/score-report";
import { answerId } from "./answer-card";
import { ResultIcon } from "./result-mark";
import { useActiveAnswer } from "./use-active-answer";

type AnswerStripProps = {
  questions: ReportQuestion[];
  shown: ReportQuestion[];
  onShowAll: () => void;
};

// Every answer at a glance, and the way to jump to one. It stays in view while they scroll.
export function AnswerStrip({ questions, shown, onShowAll }: AnswerStripProps) {
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();
  const active = useActiveAnswer(shown.map((q) => answerId(q.number)).join(","));
  if (questions.length === 0) return null;

  const jump = (question: ReportQuestion) => {
    // A filtered-out answer has to be on the page before it can be scrolled to.
    if (!shown.includes(question)) flushSync(onShowAll);
    const id = answerId(question.number);
    document
      .getElementById(id)
      ?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    document.getElementById(`${id}-title`)?.focus({ preventScroll: true });
  };

  return (
    <nav
      aria-label={t("scorecard.jumpTo")}
      className="top-(--bar,0px) z-10 border-b border-brand/20 bg-surface-tint sm:sticky cramped:static"
    >
      <div className="mx-auto flex max-w-account flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-8">
        <span aria-hidden className="text-sm font-medium">
          {t("scorecard.jumpTo")}
        </span>
        <ul className="flex flex-wrap gap-1.5">
          {questions.map((q) => (
            <li key={q.number}>
              <Button
                variant="outline"
                aria-label={t("scorecard.jumpItem", {
                  number: q.number,
                  result: t(`scorecard.result.${q.result}`),
                })}
                aria-current={active === answerId(q.number) ? "location" : undefined}
                className="gap-1.5 px-2.5 font-figures aria-current:border-foreground aria-current:font-semibold"
                onClick={() => jump(q)}
              >
                {q.number}
                <ResultIcon result={q.result} />
              </Button>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
