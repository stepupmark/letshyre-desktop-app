import { bandOf, type ScoreBand } from "@shared/scorecard/scorecard.schema";
import { BAND_SOFT, BAND_SOLID } from "@/lib/bands";

const ZONES: { band: ScoreBand; width: string }[] = [
  { band: "low", width: "40%" },
  { band: "partial", width: "30%" },
  { band: "strong", width: "30%" },
];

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
