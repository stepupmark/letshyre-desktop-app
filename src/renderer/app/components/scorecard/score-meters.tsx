import { useTranslation } from "react-i18next";
import { METRIC_KEYS } from "@shared/scorecard/scorecard.schema";
import { Fill } from "@/components/motion";
import { Panel } from "@/components/panel";
import { formatScore } from "@/lib/format-score";
import type { ScoreReport } from "@/lib/score-report";

export function CommunicationMeters({
  metrics,
  play,
}: {
  metrics: ScoreReport["metrics"];
  play: boolean;
}) {
  const { t } = useTranslation();
  return (
    <Panel className="flex-1 p-5">
      <ul className="flex h-full flex-col justify-between gap-3 text-sm">
        {METRIC_KEYS.map((key) => {
          const score = metrics[key] ?? null;
          return (
            <li
              key={key}
              className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)_auto] items-center gap-x-3"
            >
              <span className="text-muted-foreground">{t(`scorecard.metrics.${key}`)}</span>
              <Fill
                amount={(score ?? 0) / 100}
                play={play}
                className="h-1.5 rounded-full bg-muted"
                fillClassName="rounded-full bg-brand"
              />
              {score === null ? (
                <span className="text-muted-foreground">{t("scorecard.partNotScored")}</span>
              ) : (
                <span className="min-w-8 text-end font-figures">{formatScore(score)}</span>
              )}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

export function SectionTiles({
  sections,
  play,
}: {
  sections: ScoreReport["sections"];
  play: boolean;
}) {
  const { t } = useTranslation();
  return (
    <ul className="grid flex-1 grid-cols-[repeat(auto-fit,minmax(11rem,1fr))] gap-3">
      {sections.map(({ key, score, correct, count }) => (
        <li key={key} className="flex flex-col gap-2.5 rounded-xl border bg-card p-4">
          <span className="text-note font-medium text-muted-foreground">
            {t(`scorecard.section.${key}`)}
          </span>
          {score === null ? (
            <span className="text-muted-foreground">{t("scorecard.partNotScored")}</span>
          ) : (
            <span className="font-figures text-step text-brand-text">{formatScore(score)}</span>
          )}
          <Fill
            amount={(score ?? 0) / 100}
            play={play}
            className="h-1 rounded-full bg-muted"
            fillClassName="rounded-full bg-brand"
          />
          {correct !== null && (
            <span className="text-note text-muted-foreground">
              {t("scorecard.correctOf", { correct, count })}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
