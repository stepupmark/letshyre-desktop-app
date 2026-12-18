import { useReducedMotion } from "motion/react";
import { useTranslation } from "react-i18next";
import { ScoreScale } from "@/components/score-scale";
import { countResults, type ReportQuestion } from "@/lib/score-report";
import { cn } from "@/lib/cn";
import { answerId } from "./answer-card";
import { ResultDot } from "./result-mark";
import { useActiveAnswer } from "./use-active-answer";

type ScoreRailProps = {
  score: number | null;
  questions: ReportQuestion[];
  shown: ReportQuestion[];
  animationId: string;
};

// The first line of a question, without markdown, as a short label.
const firstLine = (text: string) =>
  (text.split("\n").find((line) => line.trim()) ?? "").replace(/^#+\s*|[`*_]/g, "").trim();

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
      <div className="flex flex-col gap-5 rounded-xl border bg-card p-6">
        {score === null ? (
          <p className="text-muted-foreground">{t("scorecard.notScored")}</p>
        ) : (
          <ScoreScale score={Math.round(score)} animationId={animationId} />
        )}
        {questions.length > 0 && (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t pt-4 sm:grid-cols-4 lg:grid-cols-2">
            {(["correct", "incorrect", "unmarked", "unanswered"] as const).map((result) => (
              <div key={result} className="flex flex-col-reverse gap-0.5">
                <dt className="text-xs text-muted-foreground">{t(`scorecard.result.${result}`)}</dt>
                <dd className="text-label font-bold tabular-nums">{counts[result]}</dd>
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
                  "flex min-h-11 items-center gap-3 rounded-lg border border-transparent px-3 py-2 text-start text-sm text-muted-foreground transition-colors duration-(--duration-fast) outline-none hover:border-border hover:bg-card focus-visible:ring-3 focus-visible:ring-ring",
                  isActive && "border-border bg-card font-semibold text-foreground",
                )}
              >
                <span
                  className={cn(
                    "grid size-6 shrink-0 place-items-center rounded-md text-xs font-semibold tabular-nums",
                    isActive ? "bg-foreground text-background" : "bg-muted text-muted-foreground",
                  )}
                >
                  <span className="sr-only">{t("scorecard.question", { number: q.number })}</span>
                  <span aria-hidden>{q.number}</span>
                </span>
                <span className="min-w-0 flex-1 truncate">{firstLine(q.text)}</span>
                <ResultDot result={q.result} />
              </button>
            );
          })}
        </nav>
      )}
    </aside>
  );
}
