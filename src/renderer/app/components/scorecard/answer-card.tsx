import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { CodeBlock, QuestionContent } from "@/components/question-content";
import type { ReportQuestion } from "@/lib/score-report";
import { AnswerBody } from "./answer-body";
import { ResultMark } from "./result-mark";

export const answerId = (number: number) => `answer-${number}`;

export function AnswerCard({ q, audio }: { q: ReportQuestion; audio: ReactNode }) {
  const { t } = useTranslation();
  return (
    <article
      id={answerId(q.number)}
      aria-labelledby={`${answerId(q.number)}-title`}
      className="flex scroll-mt-24 flex-col gap-4 rounded-xl border bg-card p-5 sm:p-6"
    >
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h3
          id={`${answerId(q.number)}-title`}
          tabIndex={-1}
          className="flex items-baseline gap-2 rounded-sm text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="font-semibold tabular-nums">
            {t("scorecard.question", { number: q.number })}
          </span>
          <span aria-hidden className="text-muted-foreground">
            ·
          </span>
          <span className="text-muted-foreground">{t(`scorecard.kind.${q.kind}`)}</span>
        </h3>
        <ResultMark result={q.result} />
      </header>
      <QuestionContent source={q.text} className="text-label font-medium wrap-anywhere" />
      {q.codeSnippet && <CodeBlock code={q.codeSnippet} />}
      <AnswerBody q={q} audio={audio} />
      {q.feedback && (
        <div className="flex flex-col gap-1.5 border-t pt-4">
          <h4 className="text-xs font-medium text-muted-foreground">{t("scorecard.assessment")}</h4>
          <p className="max-w-prose text-sm text-pretty">{q.feedback}</p>
        </div>
      )}
    </article>
  );
}
