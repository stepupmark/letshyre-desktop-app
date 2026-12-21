import { useTranslation } from "react-i18next";
import { COUNTED_STAGES, INDICATOR_STAGES, type IndicatorStageId } from "../lib/setup-steps";

export function StepCounter({ current }: { current: IndicatorStageId }) {
  const { t } = useTranslation();
  const stage = INDICATOR_STAGES.find((each) => each.id === current);
  if (!stage) return null;
  const index = COUNTED_STAGES.findIndex((each) => each.id === current);
  return (
    <p className="text-sm whitespace-nowrap text-muted-foreground">
      {index >= 0 ? (
        <>
          <span className="font-medium text-foreground tabular-nums">
            {t("flowSteps.count", { number: index + 1, total: COUNTED_STAGES.length })}
          </span>
          <span aria-hidden> · </span>
          <span className="sr-only">, </span>
          {t(stage.label)}
        </>
      ) : (
        t(stage.label)
      )}
    </p>
  );
}
