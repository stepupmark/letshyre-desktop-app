import { m } from "motion/react";
import { useTranslation } from "react-i18next";
import { CheckDraw } from "@/components/motion";
import { cn } from "@/lib/cn";
import { duration, spring } from "@/lib/motion";
import type { stepsAt } from "../lib/setup-steps";

export function StepTrack({ steps, current }: ReturnType<typeof stepsAt>) {
  const { t } = useTranslation();
  return (
    <ol aria-label={t("steps.label")} className="flex items-center gap-2">
      {steps.map(({ id, label }, index) => {
        const name = t(label);
        if (index === current) {
          return (
            <m.li
              key={id}
              layout="position"
              transition={spring}
              aria-current="step"
              className="flex h-8.5 animate-pill-open items-center gap-2.5 rounded-full bg-brand-muted ps-1.25 pe-4 text-sm font-semibold text-brand-text"
            >
              <span className="grid size-6 place-items-center rounded-full bg-primary font-figures text-note text-primary-foreground">
                {index + 1}
              </span>
              {name}
            </m.li>
          );
        }
        const done = index < current;
        return (
          <m.li
            key={id}
            layout="position"
            transition={spring}
            className={cn(
              "grid size-6.5 place-items-center rounded-full border font-figures text-note font-medium max-md:hidden",
              done ? "border-brand/40 text-brand-text" : "text-muted-foreground",
            )}
          >
            {done ? (
              <CheckDraw className="size-3.5" drawFor={duration.slow} />
            ) : (
              <span aria-hidden>{index + 1}</span>
            )}
            <span className="sr-only">{done ? t("steps.done", { step: name }) : name}</span>
          </m.li>
        );
      })}
    </ol>
  );
}
