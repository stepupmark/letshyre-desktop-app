import { Check, X } from "lucide-react";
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
    <ul className="flex flex-col gap-1.5">
      {q.options.map((option, index) => {
        const chosen = option === q.answer;
        const correct = q.correctAnswer !== null && option === q.correctAnswer;
        const wrongChoice = chosen && q.result === "incorrect";
        return (
          <li
            key={`${option}-${index}`}
            className={cn(
              "flex flex-wrap items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-sm",
              chosen && q.result === "correct" && "border-band-strong/35 bg-band-strong-muted",
              wrongChoice && "border-band-low/35 bg-band-low-muted",
              correct && !chosen && "border-band-strong/35",
            )}
          >
            <span className="flex min-w-0 items-center gap-2 wrap-anywhere">
              {(correct || (chosen && q.result === "correct")) && (
                <Check aria-hidden className="size-4 shrink-0 text-band-strong" />
              )}
              {wrongChoice && <X aria-hidden className="size-4 shrink-0 text-band-low" />}
              {option}
            </span>
            {(chosen || correct) && (
              <span className="shrink-0 text-xs text-muted-foreground">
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
          <p className="max-w-prose rounded-lg border bg-muted/40 px-4 py-3 text-sm text-pretty wrap-anywhere whitespace-pre-line">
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
