import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

type QuestionAlertsProps = {
  missingId: string;
  missing: ReactNode;
  sendFailed: boolean;
  draftFailed: boolean;
  onResend: () => void;
  onResave: () => void;
};

export function QuestionAlerts({
  missingId,
  missing,
  sendFailed,
  draftFailed,
  onResend,
  onResave,
}: QuestionAlertsProps) {
  const { t } = useTranslation("questions");
  return (
    <div className="flex flex-col gap-3 empty:hidden">
      {missing && (
        <Alert id={missingId} variant="destructive">
          <AlertDescription>{missing}</AlertDescription>
        </Alert>
      )}
      {(sendFailed || draftFailed) && (
        <Alert variant="destructive">
          <AlertDescription className="flex flex-wrap items-center gap-x-3 gap-y-2">
            {t(sendFailed ? "shell.submitFailed" : "shell.draftFailed")}
            <Button
              variant="outline"
              className="h-8.5 px-3.5"
              onClick={sendFailed ? onResend : onResave}
            >
              {t("shell.retry")}
            </Button>
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
