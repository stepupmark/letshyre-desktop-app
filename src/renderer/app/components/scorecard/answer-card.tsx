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
      className="grid scroll-mt-36 gap-x-10 gap-y-4 border-t py-8 lg:grid-cols-[10rem_minmax(0,1fr)]"
    >
      <header className="flex flex-wrap items-baseline gap-x-5 gap-y-1 self-start lg:flex-col">
        <h3
          id={`${answerId(q.number)}-title`}
          tabIndex={-1}
          className="rounded-sm font-figures text-label outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {t("scorecard.question", { number: q.number })}
        </h3>
        <span className="text-sm text-muted-foreground">{t(`scorecard.kind.${q.kind}`)}</span>
        <ResultMark result={q.result} />
      </header>
      <div className="flex min-w-0 flex-col gap-5">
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
          <p className="max-w-prose text-muted-foreground">
            <strong className="font-semibold text-foreground">{t("scorecard.assessment")}</strong>{" "}
            {q.feedback}
          </p>
        )}
      </div>
    </article>
  );
}
