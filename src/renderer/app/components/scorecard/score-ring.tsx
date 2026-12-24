import { animate, m, useReducedMotion } from "motion/react";
import { useLayoutEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useFirstTime } from "@/components/motion";
import { cn } from "@/lib/cn";
import { duration, easeOut } from "@/lib/motion";

type ScoreRingProps = {
  score: number | null;
  // Fills the first time this score is seen, then stays still.
  animationId: string;
  size?: "md" | "lg";
};

export function ScoreRing({ score: raw, animationId, size = "lg" }: ScoreRingProps) {
  const { t } = useTranslation();
  const digits = useRef<HTMLSpanElement>(null);
  const first = useFirstTime(`ring:${animationId}`);
  const reduced = useReducedMotion();
  const play = first && !reduced;
  const score = raw === null ? null : Math.min(100, Math.max(0, Math.round(raw)));

  // Before paint, or the final number shows for a frame first.
  useLayoutEffect(() => {
    if (!play || score === null || !digits.current) return undefined;
    digits.current.textContent = "0";
    const run = animate(0, score, {
      duration: duration.moment,
      ease: easeOut,
      onUpdate: (value) => {
        if (digits.current) digits.current.textContent = String(Math.round(value));
      },
    });
    return () => run.complete();
  }, [play, score]);

  return (
    <div
      role="img"
      aria-label={score === null ? t("scorecards.notScored") : t("scorecard.scaleLabel", { score })}
      className={cn(
        "relative grid shrink-0 place-content-center text-center",
        size === "lg" ? "size-32 short:size-28" : "size-23",
      )}
    >
      <svg
        aria-hidden
        viewBox="0 0 100 100"
        className="absolute inset-0 -rotate-90 fill-none"
        strokeWidth={size === "lg" ? 7 : 8}
      >
        <circle cx="50" cy="50" r="46" className="stroke-muted" />
        {score !== null && score > 0 && (
          <m.circle
            cx="50"
            cy="50"
            r="46"
            strokeLinecap="round"
            className="stroke-brand"
            initial={play ? { pathLength: 0 } : false}
            animate={{ pathLength: score / 100 }}
            transition={{ duration: duration.moment, ease: easeOut }}
          />
        )}
      </svg>
      <span
        ref={digits}
        aria-hidden
        className={cn("font-figures leading-none", size === "lg" ? "text-display" : "text-heading")}
      >
        {score ?? "–"}
      </span>
      {size === "lg" && (
        <span aria-hidden className="mt-1 text-xs text-muted-foreground">
          {t("scorecard.outOf")}
        </span>
      )}
    </div>
  );
}
