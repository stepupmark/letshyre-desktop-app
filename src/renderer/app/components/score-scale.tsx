import { useTranslation } from "react-i18next";
import { bandOf, type ScoreBand } from "@shared/scorecard/scorecard.schema";
import { BAND_SOFT, BAND_SOLID, BAND_TEXT } from "@/lib/bands";
import { cn } from "@/lib/cn";
import { useFirstTime } from "./motion";

const ZONES: { band: ScoreBand; width: string }[] = [
  { band: "low", width: "40%" },
  { band: "partial", width: "30%" },
  { band: "strong", width: "30%" },
];

const TICKS = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
const LABELLED = new Set([0, 40, 70, 100]);

export function ScoreScale({ score, animationId }: { score: number; animationId: string }) {
  const { t } = useTranslation();
  const band = bandOf(score);
  const first = useFirstTime(`score:${animationId}`);
  const position = Math.min(100, Math.max(0, score));

  return (
    <figure
      role="img"
      aria-label={t("scorecard.scaleLabel", {
        score,
        band: t(`scorecards.band.${band}`),
      })}
      className="flex flex-col gap-2"
    >
      <div aria-hidden className="mb-3 flex flex-wrap items-end justify-between gap-x-5 gap-y-2">
        <span className="flex items-baseline gap-2">
          <span className="text-5xl leading-none font-semibold tracking-tight tabular-nums">
            {score}
          </span>
          <span className="text-sm text-muted-foreground">{t("scorecard.outOf")}</span>
        </span>
        <span className={cn("text-sm font-semibold", BAND_TEXT[band])}>
          {t(`scorecard.verdict.${band}`)}
        </span>
      </div>
      <div aria-hidden dir="ltr" className="relative">
        <div className="flex h-2 gap-0.5 overflow-hidden rounded-full">
          {ZONES.map((zone) => (
            <span
              key={zone.band}
              style={{ width: zone.width }}
              className={zone.band === band ? BAND_SOLID[zone.band] : BAND_SOFT[zone.band]}
            />
          ))}
        </div>
        <span
          className={cn(
            "absolute -top-1 h-4 w-0.5 -translate-x-1/2 rounded-full bg-foreground ring-2 ring-card",
            first && "animate-score-marker",
          )}
          style={{ left: `${position}%` }}
        />
      </div>
      <div
        aria-hidden
        dir="ltr"
        className="relative h-5 text-xs text-muted-foreground tabular-nums"
      >
        {TICKS.map((tick) => (
          <span
            key={tick}
            className="absolute top-0 flex -translate-x-1/2 flex-col items-center gap-0.5 first:translate-x-0 last:-translate-x-full"
            style={{ left: `${tick}%` }}
          >
            <span className={cn("w-px bg-border", LABELLED.has(tick) ? "h-1.5" : "h-1")} />
            {LABELLED.has(tick) && tick}
          </span>
        ))}
      </div>
      <div aria-hidden dir="ltr" className="flex text-xs">
        {ZONES.map((zone) => (
          <span
            key={zone.band}
            style={{ width: zone.width }}
            className={cn(
              "text-center text-muted-foreground",
              zone.band === band && cn("font-semibold", BAND_TEXT[zone.band]),
            )}
          >
            {t(`scorecards.band.${zone.band}`)}
          </span>
        ))}
      </div>
    </figure>
  );
}

// The same rule in a row: three zones and a tick at the score.
export function MiniScale({ score }: { score: number | null }) {
  const band = score === null ? null : bandOf(score);
  return (
    <span
      aria-hidden
      dir="ltr"
      className="relative flex h-1.5 w-24 min-w-0 gap-px overflow-hidden rounded-full"
    >
      {ZONES.map((zone) => (
        <span
          key={zone.band}
          style={{ width: zone.width }}
          className={zone.band === band ? BAND_SOLID[zone.band] : BAND_SOFT[zone.band]}
        />
      ))}
      {score !== null && (
        <span
          className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-foreground"
          style={{ left: `${score}%` }}
        />
      )}
    </span>
  );
}
