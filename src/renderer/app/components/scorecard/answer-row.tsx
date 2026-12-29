import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { CodeBlock, QuestionContent } from "@/components/question-content";
import { AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import type { ReportQuestion } from "@/lib/score-report";
import { AnswerBody } from "./answer-body";
import { ResultBadge } from "./result-badge";

const firstLineOf = (text: string) =>
  (text.trim().split("\n")[0] ?? "").replace(/^#+\s*|`|\*\*/g, "");

const LONG_QUESTION = 120;

export function AnswerRow({ q, audio }: { q: ReportQuestion; audio: ReactNode }) {
  const { t } = useTranslation();
  const hasMore = q.text.trim().includes("\n") || q.text.length > LONG_QUESTION;
  const number = t("scorecard.question", { number: q.number });
  return (
    <AccordionItem value={q.number}>
      <AccordionTrigger className="items-center gap-4 rounded-none px-5 py-3.5 hover:bg-subtle hover:no-underline focus-visible:ring-inset">
        <span className="flex min-w-0 flex-1 items-start gap-3">
          <span
            aria-hidden
            className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-md bg-brand-muted font-figures text-xs font-semibold text-brand-text"
          >
            {q.number}
          </span>
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="text-note font-normal text-muted-foreground">
              <span className="sr-only">{number} · </span>
              {t(`scorecard.kind.${q.kind}`)}
            </span>
            <span className="line-clamp-2 wrap-anywhere">{firstLineOf(q.text) || number}</span>
          </span>
        </span>
        <ResultBadge result={q.result} />
      </AccordionTrigger>
      <AccordionContent className="flex flex-col gap-4 ps-14 pe-5 pt-1 pb-5 [&_p:not(:last-child)]:mb-0">
        {hasMore && <QuestionContent source={q.text} className="max-w-prose wrap-anywhere" />}
        {q.codeSnippet && <CodeBlock code={q.codeSnippet} />}
        <AnswerBody q={q} audio={audio} />
        {q.feedback && (
          <div className="flex flex-col gap-1 rounded-lg bg-subtle p-3">
            <h4 className="text-note font-medium text-brand-text">{t("scorecard.assessment")}</h4>
            <p dir="auto" className="max-w-prose">
              {q.feedback}
            </p>
          </div>
        )}
      </AccordionContent>
    </AccordionItem>
  );
}
