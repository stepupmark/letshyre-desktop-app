import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { useId, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Spinner } from "@/components/motion";
import { Panel } from "@/components/panel";
import { SectionTitle } from "@/components/section-title";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CandidateAvatar } from "@/features/account";
import { ProfileGateNote, profileQuery } from "@/features/profile";

type InterviewPanelProps = {
  name: string;
  disabled: boolean;
  starting: boolean;
  error: string | null;
  onStart: () => void;
};

export function InterviewPanel({ name, disabled, starting, error, onStart }: InterviewPanelProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const profile = useQuery(profileQuery());
  const attempts = profile.data?.attempts;
  const unavailable = profile.isError || (!attempts && !profile.isPending);

  let note: ReactNode = t("dashboard.checkingAttempts");
  if (unavailable) note = t("dashboard.attemptsUnavailable");
  else if (attempts && attempts.remaining <= 0) note = t("dashboard.attemptsExhausted");
  else if (attempts) {
    note = t("account.attemptsLeft", { remaining: attempts.remaining, max: attempts.max });
  }

  return (
    <Panel aria-labelledby={titleId} className="flex flex-col gap-5 p-7 short:gap-4 short:p-5">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-4">
        <CandidateAvatar name={name} className="size-15 rounded-xl *:rounded-xl after:rounded-xl" />
        <div className="min-w-0 flex-1 basis-56">
          <SectionTitle id={titleId}>
            {profile.data?.role ?? t("dashboard.interviewTitle")}
          </SectionTitle>
          <p role="status" className="mt-0.5 font-figures text-sm text-muted-foreground">
            {note}
          </p>
        </div>
        {unavailable && (
          <Button
            variant="outline"
            className="h-10 px-4"
            disabled={profile.isFetching}
            onClick={() => void profile.refetch()}
          >
            {t(profile.isFetching ? "dashboard.checkingAttempts" : "dashboard.retryAttempts")}
          </Button>
        )}
        <Button className="h-10.5 press px-5" disabled={disabled} onClick={onStart}>
          <Spinner show={starting} />
          {t("dashboard.takeInterview")}
          <ArrowRight aria-hidden className="rtl:-scale-x-100" />
        </Button>
      </div>
      {profile.data?.profileComplete === false && <ProfileGateNote />}
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </Panel>
  );
}
