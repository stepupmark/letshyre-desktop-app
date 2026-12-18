import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { CodeBlock } from "@/components/question-content";
import type { ReportQuestion } from "@/lib/score-report";
import { cn } from "@/lib/cn";

function Labelled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <h4 className="text-xs font-medium text-muted-foreground">{label}</h4>
      {children}
    </div>
  );
}

function Options({ q }: { q: ReportQuestion }) {
  const { t } = useTranslation();
  return (
    <ul className="flex flex-col gap-2">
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
              "flex items-center gap-3 rounded-lg border px-4 py-3 text-sm",
              right && "border-band-strong/35 bg-band-strong-muted",
              wrong && "border-band-low/35 bg-band-low-muted",
              !right && !wrong && "bg-muted/40 text-muted-foreground",
            )}
          >
            <span
              aria-hidden
              className={cn(
                "grid size-7 shrink-0 place-items-center rounded-md text-xs font-bold",
                right && "bg-band-strong text-primary-foreground",
                wrong && "bg-band-low text-primary-foreground",
                !right && !wrong && "bg-muted text-muted-foreground",
              )}
            >
              {letter}
            </span>
            <span className="min-w-0 flex-1 wrap-anywhere">
              <span className="sr-only">{letter}. </span>
              {option}
            </span>
            {(chosen || correct) && (
              <span
                className={cn(
                  "shrink-0 text-xs font-semibold",
                  right ? "text-band-strong" : "text-band-low",
                )}
              >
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
          <p className="rounded-lg border bg-muted/40 px-4 py-3.5 text-sm leading-relaxed text-pretty wrap-anywhere whitespace-pre-line">
            {q.answer}
          </p>
        )}
      </Labelled>
      {showCorrect && (
        <Labelled label={t("scorecard.correctAnswer")}>
          <p className="text-sm wrap-anywhere whitespace-pre-wrap">{q.correctAnswer}</p>
        </Labelled>
      )}
    </>
  );
}
