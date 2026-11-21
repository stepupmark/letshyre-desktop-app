import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { exitInterview } from "../api/interview.api";
import { PageTitle } from "@/components/ui/page-title";

// Shown when the page cannot render the interview, so the candidate always has a way on.
export function InterviewError() {
  const { t } = useTranslation();
  const exit = useMutation({ mutationKey: ["interview", "exit"], mutationFn: exitInterview });

  return (
    <main className="grid min-h-screen place-items-center bg-background p-8">
      <div role="alert" className="flex max-w-md flex-col items-center gap-4 text-center">
        <PageTitle size="notice">{t("interviewWindow.errorTitle")}</PageTitle>
        <p className="text-muted-foreground">{t("interviewWindow.errorBody")}</p>
        <div className="flex gap-3">
          <Button onClick={() => window.location.reload()}>{t("interviewWindow.reload")}</Button>
          <Button variant="outline" disabled={exit.isPending} onClick={() => exit.mutate()}>
            {t("interviewWindow.exit")}
          </Button>
        </div>
      </div>
    </main>
  );
}
