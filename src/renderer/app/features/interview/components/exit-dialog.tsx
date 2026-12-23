import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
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
  const stay = useRef<HTMLButtonElement>(null);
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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent initialFocus={stay} className="sm:max-w-md">
        <DialogTitle className="text-section font-semibold">
          {t(practice ? "interviewWindow.exitTitlePractice" : "interviewWindow.exitTitle")}
        </DialogTitle>
        <DialogDescription className="text-base">
          {t(practice ? "interviewWindow.exitBodyPractice" : "interviewWindow.exitBody")}
        </DialogDescription>
        <p className="text-sm text-muted-foreground">
          {t("interviewWindow.emergency", { keys: emergencyKeys() })}
        </p>
        <div className="flex justify-end gap-3">
          <Button ref={stay} variant="outline" onClick={() => onOpenChange(false)}>
            {t("interviewWindow.exitCancel")}
          </Button>
          <Button
            variant="destructive"
            disabled={exit.isPending}
            onClick={() => exit.mutate(undefined, { onSettled: () => onOpenChange(false) })}
          >
            {t(practice ? "interviewWindow.exitConfirmPractice" : "interviewWindow.exitConfirm")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
