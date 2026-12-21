import { useTranslation } from "react-i18next";
import { COUNTED_STAGES, type IndicatorStageId } from "../lib/setup-steps";

// The security check comes before the counted steps and has no number.
export function StepCounter({ current }: { current: IndicatorStageId | null }) {
  const { t } = useTranslation();
  const index = COUNTED_STAGES.findIndex((each) => each.id === current);
  const stage = COUNTED_STAGES[index];
  if (!stage) return null;
  return (
    <p className="text-[0.8rem] text-muted-foreground">
      <span className="font-medium text-primary tabular-nums">
        {t("flowSteps.count", { number: index + 1, total: COUNTED_STAGES.length })}
      </span>
      <span aria-hidden> · </span>
      <span className="sr-only">, </span>
      {t(stage.label)}
    </p>
  );
}
