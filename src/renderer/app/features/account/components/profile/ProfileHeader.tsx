import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, BriefcaseBusiness, MapPin } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { CandidateProfile } from "@shared/profile/profile.schema";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { PageTitle } from "@/components/ui/page-title";
import { profilePhotoQuery } from "@/features/profile";

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

export function ProfileHeader({ profile }: { profile: CandidateProfile }) {
  const { t } = useTranslation();
  const photo = useQuery({ ...profilePhotoQuery(), enabled: Boolean(profile.photoUrl) });
  const latest = profile.experience[0];
  const headline =
    profile.role ?? ([latest?.role, latest?.company].filter(Boolean).join(", ") || null);
  const years =
    profile.years === null
      ? null
      : profile.years === 0
        ? t("profilePage.fresher")
        : t("profilePage.years", { count: Math.round(profile.years * 10) / 10 });

  return (
    <header className="flex flex-wrap items-center gap-x-10 gap-y-6">
      <div className="flex min-w-0 items-center gap-5">
        <Avatar className="size-20 ring-1 ring-border">
          {photo.data && (
            <AvatarImage
              src={photo.data}
              alt=""
              className="animate-in duration-(--duration-base) ease-out fade-in-0"
            />
          )}
          <AvatarFallback className="text-2xl">{initialsOf(profile.name)}</AvatarFallback>
        </Avatar>
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <PageTitle size="page">{profile.name}</PageTitle>
            {profile.verified && (
              <span className="inline-flex items-center gap-1 text-sm font-medium text-primary">
                <BadgeCheck aria-hidden className="size-4" />
                {t("profilePage.verified")}
              </span>
            )}
          </div>
          {headline && <p className="text-muted-foreground">{headline}</p>}
          <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
            {profile.location && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin aria-hidden className="size-4" />
                {profile.location}
              </span>
            )}
            {years && (
              <span className="inline-flex items-center gap-1.5">
                <BriefcaseBusiness aria-hidden className="size-4" />
                {years}
              </span>
            )}
          </p>
        </div>
      </div>
    </header>
  );
}
