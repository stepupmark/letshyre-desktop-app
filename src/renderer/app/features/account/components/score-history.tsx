import { useTranslation } from "react-i18next";
import { bandOf, type ScorecardItem } from "@shared/scorecard/scorecard.schema";
import { BAND_SOLID } from "@/lib/bands";
import { cn } from "@/lib/cn";
import { dateOf, shortDateOf } from "../lib/format";
import { changeSince } from "../lib/history";
import { ScoreChange } from "./score-change";

const HISTORY = 12;

export function ScoreHistory({ items }: { items: ScorecardItem[] }) {
  const { t } = useTranslation();
  const scored = items
    .filter((item) => item.score !== null)
    .slice(0, HISTORY)
    .toReversed();
  const latest = items[0];
  const change = latest ? changeSince(items, latest.id) : null;
  if (scored.length < 2) return null;
  const first = shortDateOf(scored[0]?.takenAt ?? null);
  const last = shortDateOf(scored.at(-1)?.takenAt ?? null);

  return (
    <figure className="flex flex-col gap-4 border-t bg-surface-tint p-6 @3xl:border-s @3xl:border-t-0">
      <figcaption className="flex flex-col gap-1">
        <span className="text-sm font-medium">{t("scorecards.history")}</span>
        {change && <ScoreChange change={change} className="text-sm" />}
      </figcaption>
      <ol aria-label={t("scorecards.history")} className="flex h-29 items-end gap-2 border-b">
        {scored.map((item, i) => {
          const score = item.score ?? 0;
          const newest = i === scored.length - 1;
          return (
            <li key={item.id} className="flex h-full max-w-12 flex-1 items-end">
              <span className="relative w-full" style={{ height: `${Math.max(4, score) * 0.8}%` }}>
                <span
                  className={cn(
                    "absolute inset-x-0 -top-5 text-center text-xs tabular-nums",
                    newest ? "font-semibold" : "text-muted-foreground",
                  )}
                >
                  {score}
                </span>
                <span
                  className={cn(
                    "block size-full origin-bottom rounded-t-xs",
                    BAND_SOLID[bandOf(score)],
                    !newest && "opacity-45",
                  )}
                />
              </span>
              <span className="sr-only">, {dateOf(item.takenAt) ?? t("scorecards.noDate")}</span>
            </li>
          );
        })}
      </ol>
      {first && last && (
        <div
          aria-hidden
          className="flex justify-between text-xs text-muted-foreground tabular-nums"
        >
          <span>{first}</span>
          <span>{last}</span>
        </div>
      )}
    </figure>
  );
}
