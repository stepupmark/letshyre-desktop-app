import { useQuery } from "@tanstack/react-query";
import { BadgeCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { CandidateProfile } from "@shared/profile/profile.schema";
import { PageTitle } from "@/components/page-title";
import { Panel } from "@/components/panel";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { OpenProfileWeb, profilePhotoQuery } from "@/features/profile";
import { initialsOf } from "../../lib/format";

export function ProfileHeader({ profile }: { profile: CandidateProfile }) {
  const { t } = useTranslation();
  const photo = useQuery({ ...profilePhotoQuery(), enabled: Boolean(profile.photoUrl) });
  const years =
    profile.years === null
      ? null
      : profile.years === 0
        ? t("profilePage.fresher")
        : t("profilePage.years", { count: Math.round(profile.years * 10) / 10 });
  const summary = [profile.role ?? profile.experience[0]?.role, profile.location, years]
    .filter(Boolean)
    .join(", ");

  return (
    <Panel className="flex flex-wrap items-center gap-x-5 gap-y-4 p-7 short:p-5">
      <Avatar className="size-15">
        {photo.data && (
          <AvatarImage
            src={photo.data}
            alt=""
            className="animate-in duration-(--duration-slow) ease-out fade-in-0"
          />
        )}
        <AvatarFallback className="text-section">{initialsOf(profile.name)}</AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1 basis-64">
        <div className="flex flex-wrap items-center gap-x-3">
          <PageTitle size="heading">{profile.name}</PageTitle>
          {profile.verified && (
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-text">
              <BadgeCheck aria-hidden className="size-4" />
              {t("profilePage.verified")}
            </span>
          )}
        </div>
        <p className="text-muted-foreground">{summary}</p>
      </div>
      {/* An unfinished profile has its own card above, with this button in it. */}
      {profile.profileComplete && (
        <OpenProfileWeb variant="outline" label={t("profilePage.edit")} />
      )}
    </Panel>
  );
}
