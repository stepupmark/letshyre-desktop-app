import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowRight, Headphones, ShieldCheck } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { SectionTitle } from "@/components/section-title";
import { useNavigate } from "react-router";
import { useSessionStore } from "@/features/session";
import { HAS_LANGUAGE_CHOICE, useAdvance } from "@/features/setup";
import { UpdateBanner } from "@/features/update";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/motion";
import { practiceModeMutation } from "../mutations/dashboard.mutations";
import { ProfileGateNote, profileQuery } from "@/features/profile";
import { AttemptTracker } from "./attempt-tracker";
import { firstNameOf } from "../lib/first-name";
import { CheckupCard } from "./checkup-card";
import { KeystoreWarning } from "./keystore-warning";
import { PageTitle } from "@/components/page-title";

export function DashboardScreen() {
  const { t } = useTranslation();
  const interviewId = useId();
  const user = useSessionStore((state) => state.snapshot.user);
  const navigate = useNavigate();
  const profile = useQuery(profileQuery());
  const attempts = profile.data?.attempts;
  const profileIncomplete = profile.data?.profileComplete === false;
  const canInterview =
    (attempts?.remaining ?? 0) > 0 && !profile.isError && profile.data?.profileComplete === true;
  const { advance, refusalKey, isPending: isAdvancing } = useAdvance("security");
  const start = useMutation({
    ...practiceModeMutation(),
    onSuccess: (_result, practice) => {
      if (!practice && !canInterview) return;
      if (HAS_LANGUAGE_CHOICE) void navigate("/setup/language");
      else advance(undefined, () => void navigate("/setup/security"));
    },
  });
  const isStarting = start.isPending || isAdvancing;
  const spinner = (practice: boolean) => (
    <Spinner show={isStarting && start.variables === practice} />
  );

  if (!user) return null;
  const firstName = firstNameOf(user.name);

  return (
    <div className="@container flex flex-col gap-7">
      <UpdateBanner />
      <header className="flex flex-col gap-3">
        <PageTitle size="page" className="wrap-break-word">
          {firstName ? t("dashboard.welcomeName", { name: firstName }) : t("dashboard.welcome")}
        </PageTitle>
        <p className="max-w-[72ch] text-lg/relaxed text-pretty text-muted-foreground">
          {t("dashboard.cardText")}
        </p>
      </header>

      <div className="flex min-w-0 flex-col gap-5">
        <KeystoreWarning />
        <section aria-labelledby={interviewId} className="rounded-xl border bg-card">
          <div className="grid items-center gap-5 p-6 @3xl:grid-cols-[minmax(0,1fr)_auto] @3xl:p-7">
            <div className="flex items-start gap-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-muted text-brand-text">
                <ShieldCheck aria-hidden className="size-5" />
              </span>
              <div className="flex flex-col gap-1">
                <SectionTitle id={interviewId}>{t("dashboard.interviewTitle")}</SectionTitle>
                <p className="max-w-[45ch] text-sm text-pretty text-muted-foreground">
                  {t("dashboard.securityNote")}
                </p>
              </div>
            </div>
            <Button
              size="lg"
              className="justify-self-start @3xl:justify-self-end"
              disabled={!canInterview || isStarting}
              onClick={() => start.mutate(false)}
            >
              {spinner(false)}
              {t("dashboard.takeInterview")}
              <ArrowRight aria-hidden className="rtl:-scale-x-100" />
            </Button>
          </div>
          {profileIncomplete && <ProfileGateNote />}
          <div className="border-t px-6 py-4 @3xl:px-7">
            {profile.isError || (!attempts && !profile.isPending) ? (
              <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                <p role="status" className="text-muted-foreground">
                  {t("dashboard.attemptsUnavailable")}
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={profile.isFetching}
                  onClick={() => void profile.refetch()}
                >
                  {t(profile.isFetching ? "dashboard.checkingAttempts" : "dashboard.retryAttempts")}
                </Button>
              </div>
            ) : attempts ? (
              <AttemptTracker attempts={attempts} />
            ) : (
              <p role="status" className="text-sm text-muted-foreground">
                {t("dashboard.checkingAttempts")}
              </p>
            )}
          </div>
          {(refusalKey || start.isError) && (
            <Alert variant="destructive" className="mx-6 mb-5 w-auto @3xl:mx-7">
              <AlertDescription>{t(refusalKey ?? "dashboard.startFailed")}</AlertDescription>
            </Alert>
          )}
        </section>

        <section className="rounded-xl border bg-card">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
            <Headphones aria-hidden className="size-5 shrink-0 text-primary" />
            <div className="flex min-w-44 flex-1 flex-col gap-1">
              <SectionTitle size="label">{t("dashboard.practiceTitle")}</SectionTitle>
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
    </div>
  );
}
