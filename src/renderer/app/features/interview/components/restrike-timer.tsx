import { useState } from "react";
import { useTranslation } from "react-i18next";
import { VIOLATION_COOLDOWN_MS } from "@shared/interview/violation-policy";
import { DoneMark } from "@/components/motion";
import { useCountdown } from "@/lib/use-countdown";

const COOLDOWN_SECONDS = VIOLATION_COOLDOWN_MS / 1000;

// How long until a problem left in place counts again, from when the warning opened.
export function RestrikeTimer({ still }: { still: boolean }) {
  const { t } = useTranslation("interview");
  const [restrikeAt] = useState(() => Date.now() + VIOLATION_COOLDOWN_MS);
  const seconds = useCountdown(restrikeAt);

  if (!still) {
    return (
      <p role="status" className="flex items-center gap-2.5 font-medium text-success">
        <DoneMark className="size-6" />
        {t("strike.fixed")}
      </p>
    );
  }
  return (
    <div className="flex items-center gap-2.5">
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        className="size-6 shrink-0 -rotate-90 fill-none stroke-[3]"
      >
        <circle cx="12" cy="12" r="10" className="stroke-border" />
        <circle
          cx="12"
          cy="12"
          r="10"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - seconds / COOLDOWN_SECONDS}
          className="stroke-warning transition-[stroke-dashoffset] duration-1000 ease-linear"
        />
      </svg>
      <p>
        <span role="status">
          {t("strike.notFixed")}{" "}
          {seconds > 0 ? (
            // A live region that ticks would be read out every second.
            <span className="sr-only">
              {t("strike.countsAgainIn", { seconds: COOLDOWN_SECONDS })}
            </span>
          ) : (
            t("strike.countsAgainNow")
          )}
        </span>
        {seconds > 0 && (
          <span aria-hidden className="font-figures">
            {t("strike.countsAgainIn", { seconds })}
          </span>
        )}
      </p>
    </div>
  );
}
