import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { emergencyKeys } from "@/lib/emergency-keys";
import { subscribe } from "@/lib/ipc-client";
import { exitInterview, exitShown } from "../api/interview.api";

// Opened by the emergency key chord, so a candidate is never trapped in the lockdown.
export function ExitDialog() {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const exit = useMutation({ mutationKey: ["interview", "exit"], mutationFn: exitInterview });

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
  );
}
