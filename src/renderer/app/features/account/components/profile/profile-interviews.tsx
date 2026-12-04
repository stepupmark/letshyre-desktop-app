import { useTranslation } from "react-i18next";
import type { CandidateProfile } from "@shared/profile/profile.schema";
import { Fill, useFirstTime } from "@/components/ui/motion";

// Above this the meter turns into noise; the sentence alone says it.
const MAX_SEGMENTS = 10;

// Interviews used and left, first in the side panel with the other facts about the account.
export function ProfileInterviews({
  attempts,
}: {
  attempts: NonNullable<CandidateProfile["attempts"]>;
}) {
  const { t } = useTranslation();
  const first = useFirstTime("profile-attempts");
  return (
    <section className="flex flex-col gap-3 border-t pt-5 first:border-t-0 first:pt-0">
      <h2 className="text-sm font-semibold">{t("profilePage.interviews")}</h2>
      {attempts.max <= MAX_SEGMENTS && (
        <div aria-hidden className="flex gap-1">
          {Array.from({ length: attempts.max }, (_, i) => (
            <Fill
              key={i}
              amount={i < attempts.used ? 1 : 0}
              play={first}
              delay={0.2 + i * 0.06}
              className="h-1.5 flex-1 rounded-full bg-muted"
              fillClassName="bg-primary"
            />
          ))}
        </div>
      )}
      <p className="text-sm tabular-nums">
        {t("account.attempts", { used: attempts.used, max: attempts.max })}
        <span className="text-muted-foreground">
          {", "}
          {t("profilePage.left", { count: attempts.remaining })}
        </span>
      </p>
    </section>
  );
}
