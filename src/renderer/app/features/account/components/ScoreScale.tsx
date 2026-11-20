import { useTranslation } from "react-i18next";
import { bandOf, type ScoreBand } from "@shared/account/account.schema";
import { cn } from "@/lib/cn";

const ZONES: { band: ScoreBand; width: string }[] = [
  { band: "low", width: "40%" },
  { band: "partial", width: "30%" },
  { band: "strong", width: "30%" },
];

const SOFT: Record<ScoreBand, string> = {
  low: "bg-band-low-soft",
  partial: "bg-band-partial-soft",
  strong: "bg-band-strong-soft",
};

const SOLID: Record<ScoreBand, string> = {
  low: "bg-band-low",
  partial: "bg-band-partial",
  strong: "bg-band-strong",
};

export const BAND_TEXT: Record<ScoreBand, string> = {
  low: "text-band-low",
  partial: "text-band-partial",
  strong: "text-band-strong",
};

const TICKS = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
const LABELLED = new Set([0, 40, 70, 100]);

// The score read off a graduated rule with the three bands employers see, instead of a ring.
export function ScoreScale({ score }: { score: number }) {
  const { t } = useTranslation();
  const band = bandOf(score);
  // The verdict sits on the side the score leaves empty.
  const captionEnd = score < 45;

  return (
    <figure
      role="img"
      aria-label={t("scorecard.scaleLabel", {
        score,
        band: t(`scorecards.band.${band}`),
      })}
      className="flex flex-col gap-2"
    >
      <div aria-hidden className="relative h-[4.75rem]">
        <span
          className={cn(
            "absolute bottom-1 flex flex-col gap-0.5",
            captionEnd ? "end-0 items-end text-end" : "start-0",
          )}
        >
          <span className={cn("text-sm font-semibold", BAND_TEXT[band])}>
            {t(`scorecard.verdict.${band}`)}
          </span>
          <span className="text-xs text-muted-foreground">{t("scorecard.outOf")}</span>
        </span>
        <span
          className="absolute bottom-0 flex -translate-x-1/2 animate-scale-sweep flex-col items-center"
          style={{ left: `clamp(1.5rem, ${score}%, calc(100% - 1.5rem))` }}
        >
          <span className="text-[3.25rem] leading-none font-semibold tracking-[-0.04em] tabular-nums">
            {score}
          </span>
        </span>
        <span
          className="absolute -bottom-[1.125rem] z-10 h-6 w-0.5 -translate-x-1/2 animate-scale-sweep rounded-full bg-foreground ring-2 ring-card"
          style={{ left: `${score}%` }}
        />
      </div>
      <div aria-hidden className="mt-2 flex h-2 gap-0.5 overflow-hidden rounded-full">
        {ZONES.map((zone) => (
          <span
            key={zone.band}
            style={{ width: zone.width }}
            className={zone.band === band ? SOLID[zone.band] : SOFT[zone.band]}
          />
        ))}
      </div>
      <div aria-hidden className="relative h-5 text-[0.6875rem] text-muted-foreground tabular-nums">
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
      <div aria-hidden className="flex text-xs">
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
    <span aria-hidden className="relative flex h-1.5 w-24 gap-px overflow-hidden rounded-full">
      {ZONES.map((zone) => (
        <span
          key={zone.band}
          style={{ width: zone.width }}
          className={zone.band === band ? SOLID[zone.band] : SOFT[zone.band]}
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
