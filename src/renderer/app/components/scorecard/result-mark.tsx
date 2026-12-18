import { Check, Minus, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { AnswerResult } from "@/lib/score-report";
import { cn } from "@/lib/cn";

const ICONS = { correct: Check, incorrect: X, unmarked: Minus, unanswered: Minus } as const;

export function ResultMark({ result }: { result: AnswerResult }) {
  const { t } = useTranslation();
  const Icon = ICONS[result];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold",
        result === "correct" && "bg-band-strong-muted text-band-strong",
        result === "incorrect" && "bg-band-low-muted text-band-low",
        (result === "unmarked" || result === "unanswered") && "bg-muted text-muted-foreground",
      )}
    >
      <Icon aria-hidden className="size-3.5" />
      {t(`scorecard.result.${result}`)}
    </span>
  );
}

export function ResultDot({ result }: { result: AnswerResult }) {
  const { t } = useTranslation();
  return (
    <>
      <span
        aria-hidden
        className={cn(
          "size-2 shrink-0 rounded-full",
          result === "correct" && "bg-band-strong",
          result === "incorrect" && "bg-band-low",
          (result === "unmarked" || result === "unanswered") && "bg-faint-foreground",
        )}
      />
      <span className="sr-only">{t(`scorecard.result.${result}`)}</span>
    </>
  );
}
