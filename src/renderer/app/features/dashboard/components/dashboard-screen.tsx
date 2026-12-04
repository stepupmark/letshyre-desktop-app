import { useMutation, useQuery } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { useSessionStore } from "@/features/session";
import { HAS_LANGUAGE_CHOICE, useAdvance } from "@/features/setup";
import { UpdateBanner } from "@/features/update";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Reveal, RevealItem, Spinner } from "@/components/motion";
import { practiceModeMutation } from "../mutations/dashboard.mutations";
import { profileQuery } from "@/features/profile";
import { AttemptTracker } from "./attempt-tracker";
import { CheckupCard } from "./checkup-card";
import { ProfileCard } from "./profile-card";
import { SupportFooter } from "./support-footer";
import { PageTitle } from "@/components/page-title";

export function DashboardScreen() {
  const { t } = useTranslation();
  const user = useSessionStore((state) => state.snapshot.user);
  const navigate = useNavigate();
  const profile = useQuery(profileQuery());
  const isExhausted = (profile.data?.attempts?.remaining ?? 1) <= 0;
  const { advance, refusalKey, isPending: isAdvancing } = useAdvance("security");
  const start = useMutation({
    ...practiceModeMutation(),
    onSuccess: () => {
      if (HAS_LANGUAGE_CHOICE) void navigate("/setup/language");
      else advance(undefined, () => void navigate("/setup/security"));
    },
  });
  const isStarting = start.isPending || isAdvancing;
  const spinner = (practice: boolean) => (
    <Spinner show={isStarting && start.variables === practice} />
  );

  if (!user) return null;

  return (
    <Reveal id="dashboard" className="@container flex flex-col gap-8">
      <UpdateBanner />
      <RevealItem as="header" className="flex max-w-[60ch] flex-col gap-2">
        <PageTitle size="page">
          {t("dashboard.welcomeName", { name: user.name.split(/\s+/)[0] ?? user.name })}
        </PageTitle>
        <p className="text-pretty text-muted-foreground">{t("dashboard.cardText")}</p>
      </RevealItem>

      <div className="grid items-start gap-6 @3xl:grid-cols-[minmax(0,1fr)_18rem]">
        <RevealItem className="flex flex-col gap-6">
          <section className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-8 rounded-xl border bg-card">
            <div className="col-span-2 grid grid-cols-subgrid items-center gap-y-5 p-6">
              <div className="flex flex-col gap-1.5">
                <h2 className="font-semibold">{t("dashboard.interviewTitle")}</h2>
                <p className="flex items-start gap-2 text-sm text-pretty text-muted-foreground">
                  <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
                  {t("dashboard.securityNote")}
                </p>
              </div>
              <Button
                size="lg"
                disabled={isExhausted || isStarting}
                onClick={() => start.mutate(false)}
              >
                {spinner(false)}
                {t("dashboard.takeInterview")}
              </Button>
              <div className="col-span-2">
                {profile.data?.attempts ? (
                  <AttemptTracker attempts={profile.data.attempts} />
                ) : (
                  profile.isPending && (
                    <div aria-hidden className="h-10 max-w-sm animate-pulse rounded-md bg-muted" />
                  )
                )}
              </div>
            </div>
            <div className="col-span-2 grid grid-cols-subgrid items-center border-t p-6">
              <div className="flex flex-col gap-1.5">
                <h2 className="font-semibold">{t("dashboard.practiceTitle")}</h2>
                <p className="text-sm text-pretty text-muted-foreground">
                  {t("dashboard.practiceNote")}
                </p>
              </div>
              <Button
                size="lg"
                variant="outline"
                disabled={isStarting}
                onClick={() => start.mutate(true)}
              >
                {spinner(true)}
                {t("dashboard.practice")}
              </Button>
            </div>
            {refusalKey && (
              <div className="col-span-2 border-t p-6 pt-4">
                <Alert variant="destructive">
                  <AlertDescription>{t(refusalKey)}</AlertDescription>
                </Alert>
              </div>
            )}
          </section>
          <CheckupCard />
        </RevealItem>

        <RevealItem as="aside" className="flex flex-col gap-4">
          <ProfileCard user={user} />
          <SupportFooter />
        </RevealItem>
      </div>
    </Reveal>
  );
}
