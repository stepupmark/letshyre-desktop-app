import { Check, X } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { CodeBlock } from "@/components/question-content";
import { cn } from "@/lib/cn";
import type { ReportQuestion } from "@/lib/score-report";

function Labelled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <h4 className="text-note font-medium text-muted-foreground">{label}</h4>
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
        const right = correct || (chosen && q.result === "correct");
        const wrong = chosen && q.result === "incorrect";
        return (
          <li
            key={`${option}-${index}`}
            className={cn(
              "flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg border px-3 py-2",
              right && "border-success/40 bg-success-muted",
              wrong && "border-band-low/40 bg-band-low-muted",
            )}
          >
            <span className="flex min-w-0 items-center gap-2 wrap-anywhere">
              {right && <Check aria-hidden className="size-4 shrink-0 text-success" />}
              {wrong && <X aria-hidden className="size-4 shrink-0 text-band-low" />}
              {option}
            </span>
            {(chosen || correct) && (
              <span className="text-note text-muted-foreground">
                {[chosen && t("scorecard.yourAnswer"), correct && t("scorecard.correctAnswer")]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function AnswerBody({ q, audio }: { q: ReportQuestion; audio: ReactNode }) {
  const { t } = useTranslation();
  const noAnswer = <p className="text-muted-foreground">{t("scorecard.noAnswer")}</p>;

  if (q.options.length > 0) {
    return (
      <>
        {q.result === "unanswered" && noAnswer}
        <Options q={q} />
      </>
    );
  }
  return (
    <>
      <Labelled label={t("scorecard.yourAnswer")}>
        {q.kind === "audio" ? (
          audio
        ) : q.result === "unanswered" ? (
          noAnswer
        ) : q.kind === "coding" ? (
          <CodeBlock code={q.answer} />
        ) : (
          <p className="max-w-prose wrap-anywhere whitespace-pre-line">{q.answer}</p>
        )}
      </Labelled>
      {q.correctAnswer !== null && q.result === "incorrect" && (
        <Labelled label={t("scorecard.correctAnswer")}>
          <p className="max-w-prose wrap-anywhere whitespace-pre-wrap">{q.correctAnswer}</p>
        </Labelled>
      )}
    </>
  );
}
