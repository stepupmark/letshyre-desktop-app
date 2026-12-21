import { useTranslation } from "react-i18next";
import { COUNTED_STAGES, INDICATOR_STAGES, type IndicatorStageId } from "../lib/setup-steps";

export function StepCounter({ current }: { current: IndicatorStageId | null }) {
  const { t } = useTranslation();
  const index = COUNTED_STAGES.findIndex((each) => each.id === current);
  const stage = INDICATOR_STAGES.find((each) => each.id === current);
  if (!stage) return null;
  return (
    <p className="text-xs text-muted-foreground">
      <span className="font-medium text-primary tabular-nums">
        {index === -1
          ? t("flowSteps.beforeStart")
          : t("flowSteps.count", { number: index + 1, total: COUNTED_STAGES.length })}
      </span>
      <span aria-hidden> · </span>
      <span className="sr-only">, </span>
      {t(stage.label)}
    </p>
  );
}
