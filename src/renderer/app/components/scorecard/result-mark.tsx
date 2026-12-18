import { Check, Minus, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { AnswerResult } from "@/lib/score-report";
import { cn } from "@/lib/cn";

const ICONS = { correct: Check, incorrect: X, unmarked: Minus, unanswered: Minus } as const;

export function ResultMark({ result, compact }: { result: AnswerResult; compact?: boolean }) {
  const { t } = useTranslation();
  const Icon = ICONS[result];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5",
        compact ? "text-xs" : "text-sm",
        result === "correct" && "font-medium text-band-strong",
        result === "incorrect" && "font-medium text-band-low",
        (result === "unmarked" || result === "unanswered") && "text-muted-foreground",
      )}
    >
      <Icon aria-hidden className={compact ? "size-3.5" : "size-4"} />
      {t(`scorecard.result.${result}`)}
    </span>
  );
}
