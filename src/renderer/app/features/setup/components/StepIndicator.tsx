import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import { INDICATOR_STEPS, type IndicatorStepId } from "../lib/setup-steps";

type StepIndicatorProps = { current: IndicatorStepId };

export function StepIndicator({ current }: StepIndicatorProps) {
  const { t } = useTranslation();
  const index = INDICATOR_STEPS.findIndex((step) => step.id === current);
  const step = INDICATOR_STEPS[index];

  return (
    <nav
      aria-label={
        step &&
        t("flowSteps.progress", {
          number: index + 1,
          total: INDICATOR_STEPS.length,
          name: t(step.label),
        })
      }
    >
      <ol className="flex items-center gap-2">
        {INDICATOR_STEPS.map((item, position) => {
          const isDone = position < index;
          const isCurrent = position === index;
          return (
            <li
              key={item.id}
              className="flex flex-1 items-center gap-2"
              aria-current={isCurrent ? "step" : undefined}
            >
              <span
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-medium",
                  isDone && "border-primary bg-primary text-primary-foreground",
                  isCurrent && "border-primary text-primary",
                )}
              >
                {isDone ? <Check aria-hidden className="size-3.5" /> : position + 1}
              </span>
              <span
                className={cn("hidden text-sm md:inline", !isCurrent && "text-muted-foreground")}
              >
                {t(item.label)}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
