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
      className="w-full"
      aria-label={
        step &&
        t("flowSteps.progress", {
          number: index + 1,
          total: INDICATOR_STEPS.length,
          name: t(step.label),
        })
      }
    >
      <ol className="flex items-center">
        {INDICATOR_STEPS.map((item, position) => {
          const isDone = position < index;
          const isCurrent = position === index;
          return (
            <li
              key={item.id}
              className="flex items-center gap-2.5 not-last:flex-1"
              aria-current={isCurrent ? "step" : undefined}
            >
              <span
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums",
                  isDone && "border-primary bg-card text-primary",
                  isCurrent && "border-primary bg-primary text-primary-foreground",
                  !isDone && !isCurrent && "border-input bg-card text-muted-foreground",
                )}
              >
                {isDone ? <Check aria-hidden className="size-3.5" strokeWidth={3} /> : position + 1}
              </span>
              <span
                className={cn(
                  "text-sm whitespace-nowrap",
                  isCurrent ? "font-medium text-foreground" : "text-muted-foreground",
                  isDone && "text-foreground",
                )}
              >
                {t(item.label)}
              </span>
              {/* The line to the next step fills once this one is done. */}
              {position < INDICATOR_STEPS.length - 1 && (
                <span
                  aria-hidden
                  className={cn("mx-2 h-px min-w-4 flex-1", isDone ? "bg-primary" : "bg-border")}
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
