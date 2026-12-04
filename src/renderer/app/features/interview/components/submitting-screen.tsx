import { useMutation } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { InterviewView } from "@shared/interview/interview-machine";
import { Button } from "@/components/ui/button";
import { PageTitle } from "@/components/page-title";
import { exitMutation, retrySubmitMutation } from "../mutations/interview.mutations";
import { TERMINATION_COPY } from "../lib/interview-copy";

type SubmittingScreenProps = { view: InterviewView };

export function SubmittingScreen({ view }: SubmittingScreenProps) {
  const { t } = useTranslation("interview");
  const retry = useMutation(retrySubmitMutation());
  const leave = useMutation(exitMutation());
  const failed = view.phase === "autoSubmitFailed";
  const copy = view.reason ? TERMINATION_COPY[view.reason] : null;

  return (
    <div className="grid min-h-screen place-items-center px-6">
      <div className="flex w-full max-w-md flex-col gap-5 rounded-xl border border-t-4 border-t-primary bg-card p-8">
        {copy && (
          <div className="flex flex-col gap-2">
            <PageTitle size="notice">{t(copy.title)}</PageTitle>
            <p className="text-pretty text-muted-foreground">
              {t(copy.description, { violations: view.strikes, disconnects: view.disconnects })}
            </p>
          </div>
        )}
        {failed ? (
          <div className="flex flex-col gap-4 border-t pt-5">
            <div className="flex flex-col gap-1">
              <p className="font-medium text-destructive">
                {t("autoSubmitLoader.submissionFailed")}
              </p>
              <p className="text-sm text-pretty text-muted-foreground">
                {t("autoSubmitLoader.waitingOffline")}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button
                disabled={retry.isPending || !view.canRetrySubmission}
                onClick={() => retry.mutate()}
              >
                {retry.isPending && <LoaderCircle aria-hidden className="animate-spin" />}
                {t("autoSubmitLoader.tryAgain")}
              </Button>
              <Button variant="outline" disabled={leave.isPending} onClick={() => leave.mutate()}>
                {t("autoSubmitLoader.leave")}
              </Button>
            </div>
          </div>
        ) : (
          <p
            className={
              copy
                ? "flex items-center gap-2 border-t pt-5 font-medium"
                : "flex items-center gap-2 font-medium"
            }
            role="status"
          >
            <LoaderCircle aria-hidden className="size-5 animate-spin text-primary" />
            {t("autoSubmitLoader.submittingInterview")}
          </p>
        )}
      </div>
    </div>
  );
}
