import { animate, m, useReducedMotion } from "motion/react";
import { useLayoutEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useFirstTime } from "@/components/motion";
import { formatScore } from "@/lib/format-score";
import { duration, easeOut } from "@/lib/motion";

const TICKS = Array.from({ length: 10 }, (_, index) => index * 36);

// Fills the first time this score is seen, then stays still.
type ScoreRingProps = { score: number | null; animationId: string };

export function ScoreRing({ score, animationId }: ScoreRingProps) {
  const { t } = useTranslation();
  const digits = useRef<HTMLSpanElement>(null);
  const first = useFirstTime(`ring:${animationId}`);
  const reduced = useReducedMotion();
  const play = first && !reduced;
  const shown = score === null ? "–" : formatScore(score);

  // Before paint, or the final number shows for a frame first.
  useLayoutEffect(() => {
    if (!play || score === null || !digits.current) return undefined;
    digits.current.textContent = "0";
    const run = animate(0, score, {
      duration: duration.moment,
      ease: easeOut,
      onUpdate: (value) => {
        if (!digits.current) return;
        digits.current.textContent = value === score ? shown : String(Math.round(value));
      },
    });
    return () => run.complete();
  }, [play, score, shown]);

  return (
    <div
      role="img"
      aria-label={
        score === null ? t("scorecard.partNotScored") : t("scorecard.scaleLabel", { score: shown })
      }
      className="relative grid size-32 shrink-0 place-content-center text-center short:size-28"
    >
      <svg
        aria-hidden
        viewBox="0 0 120 120"
        className="absolute inset-0 -rotate-90 fill-none"
        strokeWidth={8}
      >
        <circle cx="60" cy="60" r="52" className="stroke-muted" />
        {TICKS.map((angle) => (
          <line
            key={angle}
            x1="100"
            x2="103"
            y1="60"
            y2="60"
            strokeWidth={1.5}
            strokeLinecap="round"
            transform={`rotate(${angle} 60 60)`}
            className="stroke-border"
          />
        ))}
        {score !== null && score > 0 && (
          <m.circle
            cx="60"
            cy="60"
            r="52"
            strokeLinecap="round"
            className="stroke-brand"
            initial={play ? { pathLength: 0 } : false}
            animate={{ pathLength: score / 100 }}
            transition={{ duration: duration.moment, ease: easeOut }}
          />
        )}
      </svg>
      <span ref={digits} aria-hidden className="font-figures text-display leading-none">
        {shown}
      </span>
      <span aria-hidden className="mt-1 text-xs text-muted-foreground">
        {t("scorecard.outOf")}
      </span>
    </div>
  );
}
