import { useTranslation } from "react-i18next";
import type { CandidateProfile } from "@shared/profile/profile.schema";
import { cn } from "@/lib/cn";

// The API owns max, so a bad value must not flood the page with dots.
const MAX_DOTS = 10;

type AttemptTrackerProps = { attempts: NonNullable<CandidateProfile["attempts"]> };

export function AttemptTracker({ attempts }: AttemptTrackerProps) {
  const { t } = useTranslation();
  const isExhausted = attempts.remaining <= 0;

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium">{t("dashboard.attemptsUsed")}</p>
      <div className="flex items-center gap-3">
        <div className="flex gap-1.5" aria-hidden>
          {Array.from({ length: Math.min(attempts.max, MAX_DOTS) }, (_, index) => (
            <span
              key={index}
              className={cn(
                "size-2.5 rounded-full",
                index < attempts.used ? "bg-primary" : "bg-border",
              )}
            />
          ))}
        </div>
        <span className={cn("text-sm", isExhausted ? "text-destructive" : "text-muted-foreground")}>
          {t("dashboard.attemptsRemaining", { remaining: attempts.remaining, max: attempts.max })}
        </span>
      </div>
      {isExhausted && (
        <p className="text-sm text-destructive">{t("dashboard.attemptsExhausted")}</p>
      )}
    </div>
  );
}
