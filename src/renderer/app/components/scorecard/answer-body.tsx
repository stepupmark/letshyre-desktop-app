import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { CodeBlock } from "@/components/question-content";
import type { ReportQuestion } from "@/lib/score-report";
import { cn } from "@/lib/cn";
import { ResultIcon } from "./result-mark";

function Labelled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <h4 className="text-sm font-medium text-muted-foreground">{label}</h4>
      {children}
    </div>
  );
}

function Options({ q }: { q: ReportQuestion }) {
  const { t } = useTranslation();
  return (
    <ul className="divide-y overflow-hidden rounded-lg border text-sm">
      {q.options.map((option, index) => {
        const chosen = option === q.answer;
        const correct = q.correctAnswer !== null && option === q.correctAnswer;
        const right = correct || (chosen && q.result === "correct");
        const wrong = chosen && q.result === "incorrect";
        const letter = String.fromCharCode(65 + index);
        return (
          <li
            key={`${option}-${index}`}
            className={cn(
              "flex items-center gap-4 px-4 py-2.5",
              right && "bg-band-strong-muted",
              wrong && "bg-band-low-muted",
              !right && !wrong && "text-muted-foreground",
            )}
          >
            <span aria-hidden className="w-4 shrink-0 font-semibold">
              {letter}
            </span>
            <span className="min-w-0 flex-1 wrap-anywhere">
              <span className="sr-only">{letter}. </span>
              {option}
            </span>
            {(chosen || correct) && (
              <span
                className={cn(
                  "flex shrink-0 items-center gap-1.5 font-medium",
                  right && "text-band-strong",
                  wrong && "text-band-low",
                )}
              >
                {right && <ResultIcon result="correct" />}
                {wrong && <ResultIcon result="incorrect" />}
                {chosen ? t("scorecard.yourAnswer") : t("scorecard.correctAnswer")}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

type AnswerBodyProps = { q: ReportQuestion; audio: ReactNode };

export function AnswerBody({ q, audio }: AnswerBodyProps) {
  const { t } = useTranslation();
  const showCorrect = q.correctAnswer !== null && q.result === "incorrect";

  if (q.kind === "mcq" && q.options.length > 0) return <Options q={q} />;
  return (
    <>
      <Labelled label={t("scorecard.yourAnswer")}>
        {q.kind === "audio" ? (
          audio
        ) : q.result === "unanswered" ? (
          <p className="text-sm text-muted-foreground">{t("scorecard.noAnswer")}</p>
        ) : q.kind === "coding" ? (
          <CodeBlock code={q.answer} />
        ) : (
          <p className="max-w-prose text-sm wrap-anywhere whitespace-pre-line">{q.answer}</p>
        )}
      </Labelled>
      {showCorrect && (
        <Labelled label={t("scorecard.correctAnswer")}>
          <p className="max-w-prose text-sm wrap-anywhere whitespace-pre-wrap">{q.correctAnswer}</p>
        </Labelled>
      )}
    </>
  );
}
