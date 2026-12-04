import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Headphones, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { useSessionStore } from "@/features/session";
import { HAS_LANGUAGE_CHOICE, useAdvance } from "@/features/setup";
import { UpdateBanner } from "@/features/update";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/motion";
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
    <div className="@container flex flex-col gap-7">
      <UpdateBanner />
      <header className="flex max-w-[64ch] flex-col gap-2">
        <PageTitle size="page">
          {t("dashboard.welcomeName", { name: user.name.split(/\s+/)[0] ?? user.name })}
        </PageTitle>
        <p className="text-pretty text-muted-foreground">{t("dashboard.cardText")}</p>
      </header>

      <div className="grid items-start gap-6 @3xl:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="flex min-w-0 flex-col gap-5">
          <section className="overflow-hidden rounded-xl bg-interview-panel text-interview-panel-foreground">
            <div className="grid items-end gap-6 p-6 @3xl:grid-cols-[minmax(0,1fr)_auto] @3xl:p-7">
              <div className="flex flex-col gap-2">
                <ShieldCheck aria-hidden className="mb-2 size-6 text-interview-panel-muted" />
                <h2 className="text-2xl font-semibold tracking-tight">
                  {t("dashboard.interviewTitle")}
                </h2>
                <p className="max-w-[45ch] text-sm text-pretty text-interview-panel-muted">
                  {t("dashboard.securityNote")}
                </p>
              </div>
              <Button
                size="lg"
                className="justify-self-start bg-card text-interview-panel hover:bg-interview-panel-muted focus-visible:ring-interview-panel-foreground @3xl:justify-self-end"
                disabled={isExhausted || isStarting}
                onClick={() => start.mutate(false)}
              >
                {spinner(false)}
                {t("dashboard.takeInterview")}
                <ArrowUpRight aria-hidden className="rtl:-scale-x-100" />
              </Button>
              <div className="border-t border-interview-panel-line/70 pt-4 @3xl:col-span-2">
                {profile.data?.attempts ? (
                  <AttemptTracker attempts={profile.data.attempts} />
                ) : (
                  profile.isPending && (
                    <div
                      aria-hidden
                      className="h-10 max-w-sm animate-pulse rounded-md bg-interview-panel-line/50"
                    />
                  )
                )}
              </div>
            </div>
            {refusalKey && (
              <Alert variant="destructive" className="m-4 w-auto">
                <AlertDescription>{t(refusalKey)}</AlertDescription>
              </Alert>
            )}
          </section>

          <section className="rounded-xl border bg-card">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
              <Headphones aria-hidden className="size-5 shrink-0 text-primary" />
              <div className="flex min-w-44 flex-1 flex-col gap-1">
                <h2 className="font-semibold">{t("dashboard.practiceTitle")}</h2>
                <p className="text-sm text-pretty text-muted-foreground">
                  {t("dashboard.practiceNote")}
                </p>
              </div>
              <Button variant="outline" disabled={isStarting} onClick={() => start.mutate(true)}>
                {spinner(true)}
                {t("dashboard.practice")}
              </Button>
            </div>
            <CheckupCard />
          </section>
        </div>

        <aside className="flex flex-col gap-4">
          <ProfileCard user={user} />
          <SupportFooter />
        </aside>
      </div>
    </div>
  );
}
