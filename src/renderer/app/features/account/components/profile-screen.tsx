import { useQuery } from "@tanstack/react-query";
import {
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  Compass,
  House,
  Mail,
  MapPin,
  Phone,
  Target,
  TrendingUp,
  UserRound,
  Wallet,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Loading } from "@/components/loading";
import { Skeleton } from "@/components/ui/skeleton";
import type { CandidateProfile } from "@shared/profile/profile.schema";
import { ProfileGateCard, profileQuery } from "@/features/profile";
import { dateOf, lakhsOf } from "../lib/format";
import { PageBody } from "./page-body";
import { LoadFailed } from "./page-state";
import { ProfileBackground } from "./profile/profile-background";
import { ProfileHeader } from "./profile/profile-header";
import { Fact, Facts, PayCard } from "./profile/profile-parts";

function Loaded({ profile }: { profile: CandidateProfile }) {
  const { t } = useTranslation();
  const pay = (n: number | null) =>
    n === null ? null : t("profilePage.lpa", { value: lakhsOf(n) });

  return (
    <article className="flex flex-col gap-6 short:gap-5">
      {!profile.profileComplete && <ProfileGateCard />}
      <ProfileHeader profile={profile} />
      <p className="-mb-2 flex items-center gap-2 text-sm text-muted-foreground">
        <UserRound aria-hidden className="size-4 shrink-0" />
        {t("profilePage.fromResume")}
      </p>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <ProfileBackground profile={profile} />
        <div className="grid gap-3 max-lg:grid-cols-3">
          <PayCard
            icon={Wallet}
            label={t("profilePage.currentPay")}
            value={pay(profile.pay.current)}
          />
          <PayCard
            icon={TrendingUp}
            label={t("profilePage.expectedPay")}
            value={pay(profile.pay.expected)}
          />
          <PayCard
            icon={Target}
            label={t("profilePage.desiredPay")}
            value={pay(profile.pay.desired)}
          />
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <Facts title={t("profilePage.contact")} icon={Mail}>
          <Fact icon={Mail} label={t("profilePage.email")}>
            {profile.email}
          </Fact>
          <Fact icon={Phone} label={t("profilePage.phone")}>
            {profile.phone && <span dir="ltr">{profile.phone}</span>}
          </Fact>
          <Fact icon={MapPin} label={t("profilePage.city")}>
            {profile.location}
          </Fact>
          <Fact icon={House} label={t("profilePage.address")}>
            {profile.address}
          </Fact>
        </Facts>
        <Facts title={t("profilePage.work")} icon={BriefcaseBusiness}>
          <Fact icon={Building2} label={t("profilePage.company")}>
            {profile.company}
          </Fact>
          <Fact icon={CalendarDays} label={t("profilePage.lastDay")}>
            {dateOf(profile.lastDay)}
          </Fact>
        </Facts>
        <Facts title={t("profilePage.preferences")} icon={Target}>
          <Fact icon={Compass} label={t("profilePage.industry")}>
            {profile.industry}
          </Fact>
          <Fact icon={MapPin} label={t("profilePage.places")}>
            {profile.places.length > 0 && (
              <ul className="mt-1 flex flex-wrap gap-1.5">
                {profile.places.map((place) => (
                  <li key={place} className="rounded-md bg-brand-muted px-2 py-0.5 text-brand-text">
                    {place}
                  </li>
                ))}
              </ul>
            )}
          </Fact>
        </Facts>
      </div>
    </article>
  );
}

export function ProfileScreen() {
  const { t } = useTranslation();
  const query = useQuery(profileQuery());
  return (
    <PageBody>
      {query.data ? (
        <Loaded profile={query.data} />
      ) : query.isError ? (
        <LoadFailed onRetry={() => void query.refetch()} retrying={query.isRefetching} />
      ) : (
        <Loading label={t("profilePage.loading")} className="gap-8">
          <Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-80 rounded-xl" />
        </Loading>
      )}
    </PageBody>
  );
}
