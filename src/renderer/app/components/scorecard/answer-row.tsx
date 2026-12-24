import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { CodeBlock, QuestionContent } from "@/components/question-content";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { ReportQuestion } from "@/lib/score-report";
import { AnswerBody } from "./answer-body";
import { ResultMark } from "./result-mark";

// The row shows the question's first line as plain text; the open answer shows all of it.
const headlineOf = (text: string) =>
  (text.trim().split("\n")[0] ?? "").replace(/^#+\s*|`|\*\*/g, "");

const LONG_QUESTION = 120;

type AnswerRowProps = { q: ReportQuestion; audio: ReactNode; defaultOpen: boolean };

export function AnswerRow({ q, audio, defaultOpen }: AnswerRowProps) {
  const { t } = useTranslation();
  const hasMore = q.text.trim().includes("\n") || q.text.length > LONG_QUESTION;
  return (
    <Collapsible defaultOpen={defaultOpen} render={<li className="border-t first:border-t-0" />}>
      <h3>
        <CollapsibleTrigger className="group/answer flex w-full items-start gap-4 px-6 py-4 text-start transition-colors outline-none hover:bg-subtle focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset">
          <span className="sr-only">{t("scorecard.question", { number: q.number })}</span>
          <span
            aria-hidden
            className="grid size-6 shrink-0 place-items-center rounded-sm bg-muted font-figures text-xs font-medium"
          >
            {q.number}
          </span>
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 wrap-anywhere">{headlineOf(q.text)}</span>
            <span className="mt-0.5 block text-sm text-muted-foreground">
              {t(`scorecard.kind.${q.kind}`)}
            </span>
          </span>
          <ResultMark result={q.result} />
          <ChevronDown
            aria-hidden
            className="mt-0.5 size-4.5 shrink-0 text-muted-foreground transition-transform duration-(--duration-base) group-data-panel-open/answer:rotate-180"
          />
        </CollapsibleTrigger>
      </h3>
      <CollapsibleContent className="animate-in duration-(--duration-base) fade-in-0">
        <div className="flex flex-col gap-4 ps-16 pe-6 pb-6 max-sm:ps-6">
          {hasMore && <QuestionContent source={q.text} className="max-w-prose wrap-anywhere" />}
          {q.codeSnippet && <CodeBlock code={q.codeSnippet} />}
          <AnswerBody q={q} audio={audio} />
          {q.feedback && (
            <p className="max-w-prose text-sm text-muted-foreground">
              <strong className="font-medium text-foreground">{t("scorecard.assessment")}</strong>{" "}
              {q.feedback}
            </p>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
