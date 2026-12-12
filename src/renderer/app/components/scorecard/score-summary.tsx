import { useTranslation } from "react-i18next";
import { ScoreScale } from "@/components/score-scale";
import { cn } from "@/lib/cn";

export function ScoreSummary({
  score,
  strength,
  gap,
  animationId,
}: {
  score: number | null;
  strength: string | null;
  gap: string | null;
  animationId: string;
}) {
  const { t } = useTranslation();
  const hasFeedback = Boolean(strength || gap);

  return (
    <section
      className={cn(
        "grid overflow-hidden rounded-xl border bg-card",
        hasFeedback && "md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]",
      )}
    >
      <div className="flex min-w-0 flex-col justify-center gap-4 p-6 lg:p-8">
        {score === null ? (
          <p className="text-muted-foreground">{t("scorecard.notScored")}</p>
        ) : (
          <ScoreScale score={Math.round(score)} animationId={animationId} />
        )}
      </div>
      {hasFeedback && (
        <dl className="flex flex-col justify-center divide-y border-t bg-surface-tint md:border-s md:border-t-0">
          {strength && (
            <div className="flex flex-col gap-1.5 p-6">
              <dt className="text-sm font-semibold text-band-strong">{t("scorecard.strength")}</dt>
              <dd className="text-sm text-pretty">{strength}</dd>
            </div>
          )}
          {gap && (
            <div className="flex flex-col gap-1.5 p-6">
              <dt className="text-sm font-semibold text-band-partial">{t("scorecard.workOn")}</dt>
              <dd className="text-sm text-pretty">{gap}</dd>
            </div>
          )}
        </dl>
      )}
    </section>
  );
}
