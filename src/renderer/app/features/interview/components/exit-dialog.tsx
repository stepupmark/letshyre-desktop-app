import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { emergencyKeys } from "@/lib/emergency-keys";
import { subscribe } from "@/lib/ipc-client";
import { exitShown } from "../services/interview.service";
import { exitMutation } from "../mutations/interview.mutations";

// Opened by the emergency key chord, so a candidate is never trapped in the lockdown.
export function ExitDialog() {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const exit = useMutation(exitMutation());

  // Main shows its own dialog unless told this one opened.
  useEffect(
    () =>
      subscribe("interview.exitRequested", () => {
        setIsOpen(true);
        void exitShown().catch(() => undefined);
      }),
    [],
  );

  return (
    <>
      <Button
        className="fixed end-3 bottom-3 z-20"
        size="sm"
        variant="outline"
        onClick={() => setIsOpen(true)}
      >
        {t("interviewWindow.exitTitle")}
      </Button>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent>
          <DialogTitle>{t("interviewWindow.exitTitle")}</DialogTitle>
          <DialogDescription>{t("interviewWindow.exitBody")}</DialogDescription>
          <p className="text-xs text-muted-foreground">
            {t("interviewWindow.emergency", { keys: emergencyKeys() })}
          </p>
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setIsOpen(false)}>
              {t("interviewWindow.exitCancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={exit.isPending}
              onClick={() => exit.mutate(undefined, { onSettled: () => setIsOpen(false) })}
            >
              {t("interviewWindow.exitConfirm")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
