import { useTranslation } from "react-i18next";
import type { CandidateProfile } from "@shared/profile/profile.schema";
import { Fill } from "@/components/motion";
import { cn } from "@/lib/cn";

// The API owns max, so a bad value must not flood the page with segments.
const MAX_SEGMENTS = 10;

type AttemptTrackerProps = { attempts: NonNullable<CandidateProfile["attempts"]> };

export function AttemptTracker({ attempts }: AttemptTrackerProps) {
  const { t } = useTranslation();
  const isExhausted = attempts.remaining <= 0;

  return (
    <div className="flex max-w-sm flex-col gap-2">
      <div className="flex items-baseline justify-between gap-4 text-sm">
        <span className="font-medium">{t("dashboard.attemptsLabel")}</span>
        <span
          className={cn(
            "tabular-nums",
            isExhausted ? "font-semibold" : "text-interview-panel-muted",
          )}
        >
          {t("dashboard.attemptsRemaining", { remaining: attempts.remaining, max: attempts.max })}
        </span>
      </div>
      {attempts.max > 0 && attempts.max <= MAX_SEGMENTS && (
        <div className="flex gap-1.5" aria-hidden>
          {Array.from({ length: attempts.max }, (_, index) => (
            <Fill
              key={index}
              amount={index < attempts.remaining ? 1 : 0}
              play={false}
              className="h-1.5 flex-1 rounded-full bg-interview-panel-line"
              fillClassName="bg-interview-panel-foreground"
            />
          ))}
        </div>
      )}
      {isExhausted && (
        <p className="text-sm text-pretty text-interview-panel-muted">
          {t("dashboard.attemptsExhausted")}
        </p>
      )}
    </div>
  );
}
