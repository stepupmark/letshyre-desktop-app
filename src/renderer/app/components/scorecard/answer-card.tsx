import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { CodeBlock, QuestionContent } from "@/components/question-content";
import type { ReportQuestion } from "@/lib/score-report";
import { cn } from "@/lib/cn";
import { AnswerBody } from "./answer-body";
import { ResultMark } from "./result-mark";

const SHORT_QUESTION = 100;
const MEDIUM_QUESTION = 240;

export const answerId = (number: number) => `answer-${number}`;

export function AnswerCard({ q, audio }: { q: ReportQuestion; audio: ReactNode }) {
  const { t } = useTranslation();
  return (
    <article
      id={answerId(q.number)}
      aria-labelledby={`${answerId(q.number)}-title`}
      className="flex scroll-mt-24 flex-col gap-5 rounded-xl border bg-card px-5 py-6 sm:px-7"
    >
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className="rounded-md bg-brand-muted px-2.5 py-1 text-sm font-medium text-brand-text"
          >
            {t(`scorecard.kind.${q.kind}`)}
          </span>
          <h3
            id={`${answerId(q.number)}-title`}
            tabIndex={-1}
            className="rounded-sm font-figures text-sm font-medium text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {t("scorecard.question", { number: q.number })}
            <span className="sr-only"> {t(`scorecard.kind.${q.kind}`)}</span>
          </h3>
        </div>
        <ResultMark result={q.result} />
      </header>
      <QuestionContent
        source={q.text}
        className={cn(
          "max-w-prose wrap-anywhere",
          q.text.length <= SHORT_QUESTION
            ? "text-heading font-medium"
            : q.text.length <= MEDIUM_QUESTION
              ? "text-section font-medium"
              : "text-base",
        )}
      />
      {q.codeSnippet && <CodeBlock code={q.codeSnippet} />}
      <AnswerBody q={q} audio={audio} />
      {q.feedback && (
        <p className="text-sm text-muted-foreground">
          <strong className="font-semibold text-foreground">{t("scorecard.assessment")}</strong>{" "}
          {q.feedback}
        </p>
      )}
    </article>
  );
}
