import { Check, CircleDashed, Minus, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { AnswerResult } from "@/lib/score-report";
import { cn } from "@/lib/cn";

const ICONS = { correct: Check, incorrect: X, unmarked: Minus, unanswered: CircleDashed } as const;

export function ResultIcon({ result }: { result: AnswerResult }) {
  const Icon = ICONS[result];
  return (
    <Icon
      aria-hidden
      className={cn(
        "size-4 shrink-0",
        result === "correct" && "text-band-strong",
        result === "incorrect" && "text-band-low",
        (result === "unmarked" || result === "unanswered") && "text-muted-foreground",
      )}
    />
  );
}

export function ResultMark({ result }: { result: AnswerResult }) {
  const { t } = useTranslation();
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 pt-0.5 text-sm font-medium",
        result === "correct" && "text-band-strong",
        result === "incorrect" && "text-band-low",
        (result === "unmarked" || result === "unanswered") && "text-muted-foreground",
      )}
    >
      <ResultIcon result={result} />
      {t(`scorecard.result.${result}`)}
    </span>
  );
}
