import { animate, useReducedMotion } from "motion/react";
import { useLayoutEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useFirstTime } from "@/components/motion";
import { duration, easeOut } from "@/lib/motion";

// Counts with the ruler's marker the first time a score is seen, then stays still.
export function ScoreNumber({ score, animationId }: { score: number; animationId: string }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLSpanElement>(null);
  const first = useFirstTime(`number:${animationId}`);
  const reduced = useReducedMotion();
  const play = first && !reduced;

  // Before paint, or the final number shows for a frame first.
  useLayoutEffect(() => {
    if (!play || !ref.current) return undefined;
    ref.current.textContent = "0";
    const run = animate(0, score, {
      duration: duration.moment,
      ease: easeOut,
      onUpdate: (value) => {
        if (ref.current) ref.current.textContent = String(Math.round(value));
      },
    });
    return () => run.complete();
  }, [play, score]);

  return (
    <div
      role="img"
      aria-label={t("scorecard.scaleLabel", { score })}
      className="flex items-baseline gap-2.5"
    >
      <span ref={ref} aria-hidden className="font-figures text-display leading-none">
        {score}
      </span>
      <span aria-hidden className="text-muted-foreground">
        {t("scorecard.outOf")}
      </span>
    </div>
  );
}
