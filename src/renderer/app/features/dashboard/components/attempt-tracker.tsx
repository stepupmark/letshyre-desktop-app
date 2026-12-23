import { useTranslation } from "react-i18next";
import type { CandidateProfile } from "@shared/profile/profile.schema";
import { cn } from "@/lib/cn";

// The API owns max, so a bad value must not flood the page with marks.
const MAX_MARKS = 10;

type AttemptTrackerProps = { attempts: NonNullable<CandidateProfile["attempts"]> };

export function AttemptTracker({ attempts }: AttemptTrackerProps) {
  const { t } = useTranslation();
  const isExhausted = attempts.remaining <= 0;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {attempts.max > 0 && attempts.max <= MAX_MARKS && (
          <div className="flex gap-1.5" aria-hidden>
            {Array.from({ length: attempts.max }, (_, index) => (
              <span
                key={index}
                className={cn(
                  "h-2.5 w-7 rounded-full border",
                  index < attempts.remaining ? "border-brand bg-brand" : "border-input bg-card",
                )}
              />
            ))}
          </div>
        )}
        <span className={cn("font-figures", isExhausted && "font-semibold")}>
          {t("account.attemptsLeft", { remaining: attempts.remaining, max: attempts.max })}
        </span>
      </div>
      {isExhausted && <p className="text-muted-foreground">{t("dashboard.attemptsExhausted")}</p>}
    </div>
  );
}
