import { CircleCheck } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { VIOLATION_COOLDOWN_MS } from "@shared/interview/violation-policy";
import { useCountdown } from "@/lib/use-countdown";

const COOLDOWN_SECONDS = VIOLATION_COOLDOWN_MS / 1000;

// How long until a problem left in place counts again, from when the warning opened.
export function RestrikeTimer({ still, fixed }: { still: boolean; fixed: string }) {
  const { t } = useTranslation("interview");
  const [restrikeAt] = useState(() => Date.now() + VIOLATION_COOLDOWN_MS);
  const seconds = useCountdown(restrikeAt);

  if (!still) {
    return (
      <p role="status" className="flex items-center gap-2 font-medium text-success">
        <CircleCheck aria-hidden className="size-4.5" />
        {fixed}
      </p>
    );
  }
  return (
    <p className="text-muted-foreground">
      <span role="status">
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
  );
}
