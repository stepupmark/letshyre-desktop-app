import { m } from "motion/react";
import { useTranslation } from "react-i18next";
import { CheckDraw } from "@/components/motion";
import { cn } from "@/lib/cn";
import { duration, easeOut } from "@/lib/motion";
import { INDICATOR_STAGES, type IndicatorStageId } from "../lib/setup-steps";

export function StepIndicator({ current }: { current: IndicatorStageId }) {
  const { t } = useTranslation();
  const index = INDICATOR_STAGES.findIndex((stage) => stage.id === current);
  const stage = INDICATOR_STAGES[index];

  return (
    <nav
      className="@container flex min-w-0 flex-1 justify-center"
      aria-label={
        stage &&
        t("flowSteps.progress", {
          number: index + 1,
          total: INDICATOR_STAGES.length,
          name: t(stage.label),
        })
      }
    >
      <ol className="flex w-full max-w-3xl items-center">
        {INDICATOR_STAGES.map((item, position) => {
          const isDone = position < index;
          const isCurrent = position === index;
          return (
            <li
              key={item.id}
              className="flex items-center gap-2 not-last:flex-1"
              aria-current={isCurrent ? "step" : undefined}
            >
              <span
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums transition-colors duration-(--duration-base)",
                  isDone && "border-primary bg-card text-primary",
                  isCurrent && "border-primary bg-primary text-primary-foreground",
                  !isDone && !isCurrent && "border-input bg-muted text-muted-foreground",
                )}
              >
                {isDone ? <CheckDraw className="size-3.5" /> : position + 1}
              </span>
              <span
                className={cn(
                  "text-sm whitespace-nowrap",
                  !isCurrent && "sr-only @3xl:not-sr-only",
                  isCurrent ? "font-medium text-foreground" : "text-muted-foreground",
                  isDone && "text-foreground",
                )}
              >
                {t(item.label)}
              </span>
              {position < INDICATOR_STAGES.length - 1 && (
                <span
                  aria-hidden
                  className="relative mx-1.5 h-0.5 min-w-3 flex-1 rounded-full bg-border"
                >
                  <m.span
                    className="absolute inset-0 origin-left rounded-full bg-brand rtl:origin-right"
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
