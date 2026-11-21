import { useMutation } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { InterviewView } from "@shared/interview/interview-machine";
import { Button } from "@/components/ui/button";
import { retrySubmit } from "../api/interview.api";
import { TERMINATION_COPY } from "../lib/interview-copy";
import { PageTitle } from "@/components/ui/page-title";

type SubmittingScreenProps = { view: InterviewView };

// Why the interview stopped, while main submits it (and retries on its own if that fails).
export function SubmittingScreen({ view }: SubmittingScreenProps) {
  const { t } = useTranslation("interview");
  const retry = useMutation({ mutationKey: ["interview", "retrySubmit"], mutationFn: retrySubmit });
  const failed = view.phase === "autoSubmitFailed";
  const copy = view.reason ? TERMINATION_COPY[view.reason] : null;

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-6 py-24 text-center">
      {copy && (
        <div className="flex flex-col gap-2">
          <PageTitle>{t(copy.title)}</PageTitle>
          <p className="text-muted-foreground">
            {t(copy.description, { violations: view.strikes, disconnects: view.disconnects })}
          </p>
        </div>
      )}
      {failed ? (
        <div className="flex flex-col items-center gap-3">
          <p className="font-medium">{t("autoSubmitLoader.submissionFailed")}</p>
          <p className="text-sm text-muted-foreground">{t("autoSubmitLoader.waitingOffline")}</p>
          <Button disabled={retry.isPending} onClick={() => retry.mutate()}>
            {t("autoSubmitLoader.tryAgain")}
          </Button>
        </div>
      ) : (
        <p className="flex items-center gap-2 font-medium" role="status">
          <LoaderCircle aria-hidden className="size-5 animate-spin" />
          {t("autoSubmitLoader.submittingInterview")}
        </p>
      )}
    </div>
  );
}
