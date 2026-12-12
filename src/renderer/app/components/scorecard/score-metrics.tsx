import { useTranslation } from "react-i18next";
import { METRIC_KEYS, type Scorecard } from "@shared/scorecard/scorecard.schema";
import { ScoreMeter } from "@/components/score-meter";
import { ScoreChapter } from "./score-chapter";

export const hasMetrics = (metrics: Scorecard["metrics"]) =>
  METRIC_KEYS.some((key) => metrics[key] != null);

export function ScoreMetrics({ metrics }: { metrics: Scorecard["metrics"] }) {
  const { t } = useTranslation();
  return (
    <ScoreChapter
      id="communication"
      title={t("scorecard.communication")}
      hint={t("scorecard.communicationHint")}
    >
      <ul className="flex max-w-2xl flex-col gap-4">
        {METRIC_KEYS.map((key) => (
          <ScoreMeter
            key={key}
            label={t(`scorecard.metrics.${key}`)}
            value={metrics[key] ?? null}
            unavailable={t("scorecard.notScored")}
          />
        ))}
      </ul>
    </ScoreChapter>
  );
}
