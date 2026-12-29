import { Check, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { StatusBadge } from "@/components/status-badge";
import type { AnswerResult } from "@/lib/score-report";

export function ResultBadge({ result }: { result: AnswerResult }) {
  const { t } = useTranslation();
  if (result === "unmarked") return null;
  const tone = { correct: "success", incorrect: "danger", unanswered: "neutral" } as const;
  return (
    <StatusBadge tone={tone[result]}>
      {result === "correct" && <Check aria-hidden />}
      {result === "incorrect" && <X aria-hidden />}
      {t(`scorecard.result.${result}`)}
    </StatusBadge>
  );
}
