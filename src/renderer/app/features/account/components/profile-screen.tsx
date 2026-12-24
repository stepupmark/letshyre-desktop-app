import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Loading } from "@/components/loading";
import { Panel } from "@/components/panel";
import { Skeleton } from "@/components/ui/skeleton";
import type { CandidateProfile } from "@shared/profile/profile.schema";
import { ProfileGateCard, profileQuery } from "@/features/profile";
import { dateOf, lakhsOf } from "../lib/format";
import { PageBody } from "./page-body";
import { LoadFailed } from "./page-state";
import { ProfileBackground } from "./profile/profile-background";
import { ProfileHeader } from "./profile/profile-header";
import { Fact, Facts } from "./profile/profile-parts";

function Loaded({ profile }: { profile: CandidateProfile }) {
  const { t } = useTranslation();
  const pay = (n: number | null) =>
    n === null ? null : t("profilePage.lpa", { value: lakhsOf(n) });

  return (
    <article className="flex flex-col gap-4 short:gap-3">
      {!profile.profileComplete && <ProfileGateCard />}
      <ProfileHeader profile={profile} />
      <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_20rem] short:gap-3">
        <Panel className="p-7 short:p-6">
          <ProfileBackground profile={profile} />
        </Panel>
        <Panel className="p-7 short:p-6">
          <Facts title={t("profilePage.contact")}>
            <Fact label={t("profilePage.email")}>{profile.email}</Fact>
            <Fact label={t("profilePage.phone")}>
              {profile.phone && <span dir="ltr">{profile.phone}</span>}
            </Fact>
            <Fact label={t("profilePage.address")}>{profile.address}</Fact>
          </Facts>
          <Facts title={t("profilePage.pay")}>
            <Fact label={t("profilePage.currentPay")}>{pay(profile.pay.current)}</Fact>
            <Fact label={t("profilePage.expectedPay")}>{pay(profile.pay.expected)}</Fact>
            <Fact label={t("profilePage.desiredPay")}>{pay(profile.pay.desired)}</Fact>
          </Facts>
          <Facts title={t("profilePage.work")}>
            <Fact label={t("profilePage.company")}>{profile.company}</Fact>
            <Fact label={t("profilePage.lastDay")}>{dateOf(profile.lastDay)}</Fact>
          </Facts>
          <Facts title={t("profilePage.preferences")}>
            <Fact label={t("profilePage.industry")}>{profile.industry}</Fact>
            <Fact label={t("profilePage.places")}>
              {profile.places.length > 0 && profile.places.join(", ")}
            </Fact>
          </Facts>
        </Panel>
      </div>
      <p className="text-sm text-muted-foreground">{t("profilePage.fromResume")}</p>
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
