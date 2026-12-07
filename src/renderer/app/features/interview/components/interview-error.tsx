import { useMutation } from "@tanstack/react-query";
import { LoaderCircle, RotateCw, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { PageTitle } from "@/components/page-title";
import { StatusActions, StatusIcon, StatusScreen, StatusText } from "@/components/status-screen";
import { exitMutation } from "../mutations/interview.mutations";

// Shown when the page cannot render the interview, so the candidate always has a way on.
export function InterviewError() {
  const { t } = useTranslation();
  const exit = useMutation(exitMutation());

  return (
    <StatusScreen role="alert">
      <StatusIcon tone="danger" icon={TriangleAlert} />
      <StatusText title={<PageTitle size="notice">{t("interviewWindow.errorTitle")}</PageTitle>}>
        {t("interviewWindow.errorBody")}
      </StatusText>
      <StatusActions>
        <Button onClick={() => window.location.reload()}>
          <RotateCw aria-hidden />
          {t("interviewWindow.reload")}
        </Button>
        <Button variant="outline" disabled={exit.isPending} onClick={() => exit.mutate()}>
          {exit.isPending && <LoaderCircle aria-hidden className="animate-spin" />}
          {t("interviewWindow.exit")}
        </Button>
      </StatusActions>
    </StatusScreen>
  );
}
