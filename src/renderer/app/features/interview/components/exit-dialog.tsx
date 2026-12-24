import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { emergencyKeys } from "@/lib/emergency-keys";
import { subscribe } from "@/lib/ipc-client";
import { exitShown } from "../services/interview.service";
import { exitMutation } from "../mutations/interview.mutations";
import { interviewQuery } from "../queries/interview.queries";

type ExitDialogProps = { open: boolean; onOpenChange: (open: boolean) => void };

// Also opened by the emergency key chord, so a candidate is never trapped in the lockdown.
export function ExitDialog({ open, onOpenChange }: ExitDialogProps) {
  const { t } = useTranslation();
  const exit = useMutation(exitMutation());
  const practice = useQuery(interviewQuery()).data?.practice === true;

  // Main shows its own dialog unless told this one opened.
  useEffect(
    () =>
      subscribe("interview.exitRequested", () => {
        onOpenChange(true);
        void exitShown().catch(() => undefined);
      }),
    [onOpenChange],
  );

  return (
    <ConfirmDialog
      open={open}
      title={t(practice ? "interviewWindow.exitTitlePractice" : "interviewWindow.exitTitle")}
      body={t(practice ? "interviewWindow.exitBodyPractice" : "interviewWindow.exitBody")}
      cancelLabel={t("interviewWindow.exitCancel")}
      confirmLabel={t(
        practice ? "interviewWindow.exitConfirmPractice" : "interviewWindow.exitConfirm",
      )}
      tone="destructive"
      pending={exit.isPending}
      onCancel={() => onOpenChange(false)}
      onConfirm={() => exit.mutate(undefined, { onSettled: () => onOpenChange(false) })}
    >
      <p className="mt-4 text-sm text-muted-foreground">
        {t("interviewWindow.emergency", { keys: emergencyKeys() })}
      </p>
    </ConfirmDialog>
  );
}
