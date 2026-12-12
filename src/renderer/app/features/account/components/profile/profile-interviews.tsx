import { useTranslation } from "react-i18next";
import { SectionTitle } from "@/components/section-title";
import type { CandidateProfile } from "@shared/profile/profile.schema";
import { Fill, useFirstTime } from "@/components/motion";

// Above this the meter turns into noise; the sentence alone says it.
const MAX_SEGMENTS = 10;

export function ProfileInterviews({
  attempts,
}: {
  attempts: NonNullable<CandidateProfile["attempts"]>;
}) {
  const { t } = useTranslation();
  const first = useFirstTime("profile-attempts");
  return (
    <section className="flex flex-col gap-3 border-t pt-5 first:border-t-0 first:pt-0">
      <SectionTitle size="label">{t("profilePage.interviews")}</SectionTitle>
      {attempts.max <= MAX_SEGMENTS && (
        <div aria-hidden className="flex gap-1">
          {Array.from({ length: attempts.max }, (_, i) => (
            <Fill
              key={i}
              amount={i < attempts.remaining ? 1 : 0}
              play={first}
              delay={0.2 + i * 0.06}
              className="h-1.5 flex-1 rounded-full bg-muted"
              fillClassName="bg-brand"
            />
          ))}
        </div>
      )}
      <p className="text-sm">
        {t("profilePage.attemptsLeft", { remaining: attempts.remaining, max: attempts.max })}
      </p>
    </section>
  );
}
