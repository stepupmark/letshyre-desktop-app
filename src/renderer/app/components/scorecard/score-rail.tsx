import { useReducedMotion } from "motion/react";
import { useTranslation } from "react-i18next";
import { ScoreScale } from "@/components/score-scale";
import { countResults, type ReportQuestion } from "@/lib/score-report";
import { cn } from "@/lib/cn";
import { answerId } from "./answer-card";
import { ResultMark } from "./result-mark";
import { useActiveAnswer } from "./use-active-answer";

type ScoreRailProps = {
  score: number | null;
  questions: ReportQuestion[];
  shown: ReportQuestion[];
  animationId: string;
};

export function ScoreRail({ score, questions, shown, animationId }: ScoreRailProps) {
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();
  const counts = countResults(questions);
  const active = useActiveAnswer(shown.map((q) => answerId(q.number)).join(","));

  const jump = (number: number) => {
    const card = document.getElementById(answerId(number));
    card?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    document.getElementById(`${answerId(number)}-title`)?.focus({ preventScroll: true });
  };

  return (
    <aside className="flex flex-col gap-6 lg:sticky lg:top-6 lg:self-start">
      <div className="flex flex-col gap-5 rounded-xl border bg-card p-5">
        {score === null ? (
          <p className="text-muted-foreground">{t("scorecard.notScored")}</p>
        ) : (
          <ScoreScale score={Math.round(score)} animationId={animationId} />
        )}
        {questions.length > 0 && (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t pt-4 sm:grid-cols-4 lg:grid-cols-2">
            {(["correct", "incorrect", "unmarked", "unanswered"] as const).map((result) => (
              <div key={result} className="flex flex-col">
                <dt className="text-xs text-muted-foreground">{t(`scorecard.result.${result}`)}</dt>
                <dd className="text-section tabular-nums">{counts[result]}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      {shown.length > 0 && (
        <nav aria-label={t("scorecard.jumpTo")} className="hidden flex-col gap-1 lg:flex">
          <h2 className="px-3 pb-1 text-xs font-medium text-muted-foreground">
            {t("scorecard.jumpTo")}
          </h2>
          {shown.map((q) => {
            const isActive = active === answerId(q.number);
            return (
              <button
                key={q.number}
                type="button"
                aria-current={isActive ? "location" : undefined}
                onClick={() => jump(q.number)}
                className={cn(
                  "flex min-h-9 items-center justify-between gap-3 rounded-lg border border-transparent px-3 py-1.5 text-start text-sm transition-colors duration-(--duration-fast) outline-none hover:bg-card focus-visible:ring-3 focus-visible:ring-ring",
                  isActive && "border-border bg-card font-medium",
                )}
              >
                <span className="truncate">{t("scorecard.question", { number: q.number })}</span>
                <ResultMark result={q.result} compact />
              </button>
            );
          })}
        </nav>
      )}
    </aside>
  );
}
