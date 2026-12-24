import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Spinner } from "@/components/motion";
import type { InterviewView } from "@shared/interview/interview-machine";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PageTitle } from "@/components/page-title";
import { exitMutation, retrySubmitMutation } from "../mutations/interview.mutations";
import { TERMINATION_COPY } from "../lib/interview-copy";
import { EndingPanel } from "./ending-panel";
import { SubmitSteps } from "./submit-steps";

type SubmittingScreenProps = { view: InterviewView };

export function SubmittingScreen({ view }: SubmittingScreenProps) {
  const { t } = useTranslation("interview");
  const retry = useMutation(retrySubmitMutation());
  const leave = useMutation(exitMutation());
  const failed = view.phase === "autoSubmitFailed";
  const copy = view.reason ? TERMINATION_COPY[view.reason] : null;

  return (
    <EndingPanel>
      <PageTitle size="notice">
        {t(copy ? copy.title : "autoSubmitLoader.submittingInterview")}
      </PageTitle>
      <p className="mt-1 text-muted-foreground" role="status">
        {copy && t(copy.description, { violations: view.strikes, disconnects: view.disconnects })}{" "}
        {!failed && t("autoSubmitLoader.waitingSubmitting")}
      </p>
      <SubmitSteps failed={failed} />
      {failed && (
        <>
          <Alert variant="destructive" className="mt-4">
            <AlertTitle>{t("autoSubmitLoader.submissionFailed")}</AlertTitle>
            <AlertDescription>{t("autoSubmitLoader.waitingOffline")}</AlertDescription>
          </Alert>
          <div className="mt-7 flex flex-wrap justify-end gap-3">
            <Button
              variant="outline"
              className="h-10 px-4"
              disabled={leave.isPending}
              onClick={() => leave.mutate()}
            >
              {t("autoSubmitLoader.leave")}
            </Button>
            <Button
              className="h-10 px-4"
              disabled={retry.isPending || !view.canRetrySubmission}
              onClick={() => retry.mutate()}
            >
              <Spinner show={retry.isPending} />
              {t("autoSubmitLoader.tryAgain")}
            </Button>
          </div>
        </>
      )}
    </EndingPanel>
  );
}
