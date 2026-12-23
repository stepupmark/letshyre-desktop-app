import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { SectionTitle } from "@/components/section-title";
import { Stage, StageLayout } from "@/components/stage";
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
import { ComputerCheck } from "./computer-check";
import { KeystoreWarning } from "./keystore-warning";
import { PageTitle } from "@/components/page-title";

export function DashboardScreen() {
  const { t } = useTranslation();
  const interviewId = useId();
  const practiceId = useId();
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

  const role = profile.data?.role;

  return (
    <StageLayout
      split="page"
      className="min-h-[calc(100dvh-var(--bar,0px))]"
      stage={
        <Stage>
          <div className="ms-auto flex h-full w-full flex-col gap-10 px-4 py-8 sm:px-8 md:not-cramped:max-w-[calc(var(--container-account)*0.4)] md:not-cramped:py-12 short:gap-6 short:md:not-cramped:py-7">
            <PageTitle size="display" className="wrap-break-word short:text-page">
              {firstName ? t("dashboard.welcomeName", { name: firstName }) : t("dashboard.welcome")}
            </PageTitle>

            <section aria-labelledby={interviewId} className="flex flex-col items-start gap-5">
              <div className="flex flex-col gap-1.5">
                <SectionTitle id={interviewId}>
                  {role ? t("dashboard.interviewFor", { role }) : t("dashboard.interviewTitle")}
                </SectionTitle>
                <p className="text-muted-foreground">{t("dashboard.securityNote")}</p>
              </div>
              {profile.isError || (!attempts && !profile.isPending) ? (
                <div className="flex flex-col items-start gap-3">
                  <p role="status" className="text-muted-foreground">
                    {t("dashboard.attemptsUnavailable")}
                  </p>
                  <Button
                    variant="outline"
                    disabled={profile.isFetching}
                    onClick={() => void profile.refetch()}
                  >
                    {t(
                      profile.isFetching ? "dashboard.checkingAttempts" : "dashboard.retryAttempts",
                    )}
                  </Button>
                </div>
              ) : attempts ? (
                <AttemptTracker attempts={attempts} />
              ) : (
                <p role="status" className="text-muted-foreground">
                  {t("dashboard.checkingAttempts")}
                </p>
              )}
              {profileIncomplete && <ProfileGateNote />}
              <Button
                size="lg"
                disabled={!canInterview || isStarting}
                onClick={() => start.mutate(false)}
              >
                {spinner(false)}
                {t("dashboard.takeInterview")}
                <ArrowRight aria-hidden className="rtl:-scale-x-100" />
              </Button>
              {(refusalKey || start.isError) && (
                <Alert variant="destructive">
                  <AlertDescription>{t(refusalKey ?? "dashboard.startFailed")}</AlertDescription>
                </Alert>
              )}
            </section>

            <section
              aria-labelledby={practiceId}
              className="flex flex-col items-start gap-4 border-t border-brand/20 pt-8 short:pt-5"
            >
              <div className="flex flex-col gap-1">
                <SectionTitle size="label" id={practiceId}>
                  {t("dashboard.practiceTitle")}
                </SectionTitle>
                <p className="text-muted-foreground">{t("dashboard.practiceNote")}</p>
              </div>
              <Button
                variant="outline"
                size="lg"
                disabled={isStarting}
                onClick={() => start.mutate(true)}
              >
                {spinner(true)}
                {t("dashboard.practice")}
              </Button>
            </section>
          </div>
        </Stage>
      }
    >
      <div className="flex w-full min-w-0 flex-col gap-6 px-4 py-8 sm:px-8 md:not-cramped:max-w-[calc(var(--container-account)*0.6)] md:not-cramped:py-12 lg:ps-14 short:md:not-cramped:py-7">
        <UpdateBanner />
        <KeystoreWarning />
        <ComputerCheck />
      </div>
    </StageLayout>
  );
}
