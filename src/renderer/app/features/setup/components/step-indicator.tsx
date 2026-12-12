import { AnimatePresence, m } from "motion/react";
import { useTranslation } from "react-i18next";
import { CheckDraw } from "@/components/motion";
import { cn } from "@/lib/cn";
import { duration, easeOut, successSpring } from "@/lib/motion";
import { INDICATOR_STEPS, type IndicatorStepId } from "../lib/setup-steps";

type StepIndicatorProps = { current: IndicatorStepId };

export function StepIndicator({ current }: StepIndicatorProps) {
  const { t } = useTranslation();
  const index = INDICATOR_STEPS.findIndex((step) => step.id === current);
  const step = INDICATOR_STEPS[index];

  return (
    <nav
      className="@container min-w-0 flex-1"
      aria-label={
        step &&
        t("flowSteps.progress", {
          number: index + 1,
          total: INDICATOR_STEPS.length,
          name: t(step.label),
        })
      }
    >
      <ol className="flex flex-wrap items-center gap-y-2">
        {INDICATOR_STEPS.map((item, position) => {
          const isDone = position < index;
          const isCurrent = position === index;
          return (
            <li
              key={item.id}
              className="flex items-center gap-2.5 not-last:flex-1"
              aria-current={isCurrent ? "step" : undefined}
            >
              {/* Only a finished step pops, since the spring is kept for a success. */}
              <AnimatePresence initial={false}>
                <m.span
                  key={isDone ? "done" : isCurrent ? "current" : "todo"}
                  initial={isDone ? { scale: 0.8 } : false}
                  animate={{ scale: 1 }}
                  transition={successSpring}
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums transition-colors duration-(--duration-base)",
                    isDone && "border-primary bg-card text-primary",
                    isCurrent && "border-primary bg-primary text-primary-foreground",
                    !isDone && !isCurrent && "border-input bg-card text-muted-foreground",
                  )}
                >
                  {isDone ? <CheckDraw className="size-3.5" /> : position + 1}
                </m.span>
              </AnimatePresence>
              <span
                className={cn(
                  "text-sm sm:whitespace-nowrap",
                  !isCurrent && "sr-only @3xl:not-sr-only",
                  isCurrent ? "font-medium text-foreground" : "text-muted-foreground",
                  isDone && "text-foreground",
                )}
              >
                {t(item.label)}
              </span>
              {/* The line to the next step fills toward it once this one is done. */}
              {position < INDICATOR_STEPS.length - 1 && (
                <span aria-hidden className="relative mx-2 h-px min-w-4 flex-1 bg-border">
                  <m.span
                    className="absolute inset-0 origin-left bg-primary rtl:origin-right"
                    initial={false}
                    animate={{ scaleX: isDone ? 1 : 0 }}
                    transition={{ duration: duration.page, ease: easeOut }}
                  />
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
