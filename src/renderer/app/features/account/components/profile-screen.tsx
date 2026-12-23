import { useQuery } from "@tanstack/react-query";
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
import { ProfileInterviews } from "./profile/profile-interviews";
import { Fact, Panel } from "./profile/profile-parts";

function Loaded({ profile }: { profile: CandidateProfile }) {
  const { t } = useTranslation();
  const pay = (n: number | null) =>
    n === null ? null : t("profilePage.lpa", { value: lakhsOf(n) });

  return (
    <article className="@container flex flex-col gap-6">
      {!profile.profileComplete && <ProfileGateCard />}
      <div className="flex flex-col gap-5 rounded-xl border bg-card p-6 lg:p-7">
        <ProfileHeader profile={profile} />
        <p className="max-w-prose border-t pt-4 text-sm text-muted-foreground">
          {t("profilePage.fromResume")} {t("profilePage.editOnWeb")}
        </p>
      </div>
      <div className="grid gap-6 @3xl:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 rounded-xl border bg-card p-6">
          <ProfileBackground profile={profile} />
        </div>
        <aside className="flex flex-col gap-5 self-start rounded-xl border bg-card p-6">
          {profile.attempts && <ProfileInterviews attempts={profile.attempts} />}
          <Panel title={t("profilePage.pay")} list="grid grid-cols-3 gap-3">
            <Fact label={t("profilePage.currentPay")}>{pay(profile.pay.current)}</Fact>
            <Fact label={t("profilePage.expectedPay")}>{pay(profile.pay.expected)}</Fact>
            <Fact label={t("profilePage.desiredPay")}>{pay(profile.pay.desired)}</Fact>
          </Panel>
          <Panel title={t("profilePage.contact")}>
            <Fact label={t("profilePage.email")}>{profile.email}</Fact>
            <Fact label={t("profilePage.phone")}>
              {profile.phone && <span dir="ltr">{profile.phone}</span>}
            </Fact>
            <Fact label={t("profilePage.address")}>{profile.address}</Fact>
          </Panel>
          <Panel title={t("profilePage.work")}>
            <Fact label={t("profilePage.company")}>{profile.company}</Fact>
            <Fact label={t("profilePage.lastDay")}>{dateOf(profile.lastDay)}</Fact>
          </Panel>
          <Panel title={t("profilePage.preferences")}>
            <Fact label={t("profilePage.industry")}>{profile.industry}</Fact>
            <Fact label={t("profilePage.places")}>
              {profile.places.length > 0 && profile.places.join(", ")}
            </Fact>
          </Panel>
        </aside>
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
