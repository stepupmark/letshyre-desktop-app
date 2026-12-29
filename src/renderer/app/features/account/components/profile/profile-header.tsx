import { BadgeCheck, BriefcaseBusiness, MapPin } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { CandidateProfile } from "@shared/profile/profile.schema";
import { PageTitle } from "@/components/page-title";
import { OpenProfileWeb } from "@/features/profile";
import { monthsText } from "../../lib/format";
import { CandidateAvatar } from "../candidate-avatar";
import { InterviewsUsed } from "../interviews-used";

export function ProfileHeader({ profile }: { profile: CandidateProfile }) {
  const { t } = useTranslation();
  const { experienceMonths: months, location } = profile;
  const latest = profile.experience[0];
  const headline =
    profile.role ?? [latest?.role, latest?.company].filter((part) => part != null).join(", ");
  const facts = [
    { icon: MapPin, text: location },
    {
      icon: BriefcaseBusiness,
      text: months === null ? null : months === 0 ? t("profilePage.fresher") : monthsText(months),
    },
  ].filter(({ text }) => text);

  return (
    <header className="flex flex-wrap items-center gap-x-5 gap-y-4">
      <CandidateAvatar name={profile.name} large className="size-20 ring-4 ring-brand-muted" />
      <div className="flex min-w-0 flex-1 basis-80 flex-col gap-1">
        <div className="flex items-center gap-2">
          <PageTitle className="min-w-0 wrap-anywhere">{profile.name}</PageTitle>
          {profile.verified && (
            <span className="shrink-0 text-brand-text">
              <BadgeCheck aria-hidden className="size-6" />
              <span className="sr-only">{t("profilePage.verified")}</span>
            </span>
          )}
        </div>
        {headline && <p className="font-medium text-brand-text">{headline}</p>}
        <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground empty:hidden">
          {facts.map(({ icon: Icon, text }) => (
            <li key={text} className="flex min-w-0 items-center gap-1.5">
              <Icon aria-hidden className="size-4 shrink-0" />
              {text}
            </li>
          ))}
        </ul>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <InterviewsUsed />
        {/* An unfinished profile has its own card above, with this button in it. */}
        {profile.profileComplete && (
          <OpenProfileWeb variant="outline" label={t("profilePage.edit")} />
        )}
      </div>
    </header>
  );
}
