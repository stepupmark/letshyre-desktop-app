import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import type { Change } from "../lib/history";
import { shortDateOf } from "../lib/format";

// "Up 16 since Oct 28": the one comparison a candidate looks for first.
export function ScoreChange({ change, className }: { change: Change; className?: string }) {
  const { t } = useTranslation();
  const direction = change.points > 0 ? "up" : change.points < 0 ? "down" : "same";
  const Icon = direction === "up" ? TrendingUp : direction === "down" ? TrendingDown : Minus;
  const date = shortDateOf(change.since);
  const values = { direction, points: Math.abs(change.points), date };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 font-medium",
        direction === "up" && "text-band-strong",
        direction === "down" && "text-band-low",
        direction === "same" && "text-muted-foreground",
        className,
      )}
    >
      <Icon aria-hidden className="size-4 shrink-0" />
      {date ? t("scorecards.changeSince", values) : t("scorecards.changeSinceLast", values)}
    </span>
  );
}
