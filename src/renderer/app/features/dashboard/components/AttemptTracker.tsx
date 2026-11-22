import { useTranslation } from "react-i18next";
import type { CandidateProfile } from "@shared/profile/profile.schema";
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
        <span className="font-medium">{t("dashboard.attemptsUsed")}</span>
        <span
          className={cn("tabular-nums", isExhausted ? "text-destructive" : "text-muted-foreground")}
        >
          {t("dashboard.attemptsRemaining", { remaining: attempts.remaining, max: attempts.max })}
        </span>
      </div>
      <div className="flex gap-1" aria-hidden>
        {Array.from({ length: Math.min(attempts.max, MAX_SEGMENTS) }, (_, index) => (
          <span
            key={index}
            className={cn(
              "h-1.5 flex-1 rounded-full",
              index < attempts.used ? "bg-primary" : "bg-muted ring-1 ring-border ring-inset",
            )}
          />
        ))}
      </div>
      {isExhausted && (
        <p className="text-sm text-pretty text-destructive">{t("dashboard.attemptsExhausted")}</p>
      )}
    </div>
  );
}
