import { useMutation } from "@tanstack/react-query";
import { AppWindow } from "lucide-react";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { AlertDialogAction } from "@/components/ui/alert-dialog";
import { dismissWarningMutation } from "../mutations/interview.mutations";
import { WarningDialog } from "./warning-dialog";

// An app that opened by itself and was closed in time: the candidate is told, nothing counts.
export function AppClosedWarning({ apps }: { apps: string[] }) {
  const { t, i18n } = useTranslation("interview");
  const dismiss = useMutation(dismissWarningMutation());
  const confirmRef = useRef<HTMLButtonElement>(null);
  const names = new Intl.ListFormat(i18n.language, { type: "conjunction" }).format(apps);

  return (
    <WarningDialog
      icon={AppWindow}
      tone="warning"
      title={t("appClosed.title", { apps: names, count: apps.length })}
      description={t("appClosed.description")}
      initialFocus={confirmRef}
      error={dismiss.isError ? t("strike.dismissFailed") : null}
      actions={
        <AlertDialogAction
          ref={confirmRef}
          className="h-11.5 w-full"
          disabled={dismiss.isPending}
          onClick={() => dismiss.mutate()}
        >
          {t("appClosed.confirm")}
        </AlertDialogAction>
      }
    />
  );
}
