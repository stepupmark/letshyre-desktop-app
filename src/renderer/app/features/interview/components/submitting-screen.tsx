import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Spinner } from "@/components/motion";
import type { InterviewView } from "@shared/interview/interview-machine";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { StatusActions } from "@/components/status-screen";
import { PageTitle } from "@/components/page-title";
import { exitMutation, retrySubmitMutation } from "../mutations/interview.mutations";
import { TERMINATION_COPY } from "../lib/interview-copy";
import { SubmitSteps } from "./submit-steps";

type SubmittingScreenProps = { view: InterviewView };

export function SubmittingScreen({ view }: SubmittingScreenProps) {
  const { t } = useTranslation("interview");
  const retry = useMutation(retrySubmitMutation());
  const leave = useMutation(exitMutation());
  const failed = view.phase === "autoSubmitFailed";
  const copy = view.reason ? TERMINATION_COPY[view.reason] : null;

  return (
    <div className="grid min-h-screen place-items-center px-6">
      <div className="flex w-full max-w-md flex-col gap-5 rounded-xl border bg-card p-8">
        <div className="flex flex-col gap-2">
          <PageTitle size="notice">
            {t(copy ? copy.title : "autoSubmitLoader.submittingInterview")}
          </PageTitle>
          {copy && (
            <p className="text-pretty text-muted-foreground">
              {t(copy.description, { violations: view.strikes, disconnects: view.disconnects })}
            </p>
          )}
        </div>
        <SubmitSteps failed={failed} />
        {failed ? (
          <>
            <Alert variant="destructive">
              <AlertTitle>{t("autoSubmitLoader.submissionFailed")}</AlertTitle>
              <AlertDescription>{t("autoSubmitLoader.waitingOffline")}</AlertDescription>
            </Alert>
            <StatusActions>
              <Button
                disabled={retry.isPending || !view.canRetrySubmission}
                onClick={() => retry.mutate()}
              >
                <Spinner show={retry.isPending} />
                {t("autoSubmitLoader.tryAgain")}
              </Button>
              <Button variant="outline" disabled={leave.isPending} onClick={() => leave.mutate()}>
                {t("autoSubmitLoader.leave")}
              </Button>
            </StatusActions>
          </>
        ) : (
          <p className="text-sm text-muted-foreground" role="status">
            {t("autoSubmitLoader.waitingSubmitting")}
          </p>
        )}
      </div>
    </div>
  );
}
