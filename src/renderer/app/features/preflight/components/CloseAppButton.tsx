import { useMutation } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { CloseOutcome, CloseTarget } from "@shared/sentinel/close-plan";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { closeApp } from "../api/preflight.api";

type CloseAppButtonProps = {
  target: CloseTarget;
  name: string;
  // Runs after every attempt, so the caller re-checks the machine.
  onSettled: () => void;
};

const useOutcomeText = (outcome: CloseOutcome | "error" | undefined, name: string) => {
  const { t } = useTranslation();
  const rescan = t("preflight.rescan");
  switch (outcome) {
    case "closed":
      return t("preflightResults.closed");
    case "alreadyGone":
      return t("preflightResults.alreadyClosed");
    case "respawned":
      return t("preflightResults.killRespawnedHint", { name, rescan });
    case "accessDenied":
      return t("preflightResults.killAdminHint", { name, rescan });
    case "stillRunning":
      return t("preflightResults.killStillClosingHint", { name });
    case "error":
      return t("preflightResults.closeErrorManual");
    default:
      return null;
  }
};

export function CloseAppButton({ target, name, onSettled }: CloseAppButtonProps) {
  const { t } = useTranslation();
  const [isConfirming, setIsConfirming] = useState(false);
  const close = useMutation({
    mutationKey: ["apps", "close"],
    mutationFn: () => closeApp(target),
    onSettled,
  });
  const outcome = close.isError ? "error" : close.data;
  const message = useOutcomeText(outcome, name);

  return (
    <div className="flex flex-col items-start gap-1">
      <Button
        size="sm"
        variant="outline"
        disabled={close.isPending}
        onClick={() => setIsConfirming(true)}
      >
        {close.isPending && <LoaderCircle aria-hidden className="animate-spin" />}
        {name ? t("preflightResults.closeApp", { name }) : t("preflightResults.close")}
      </Button>
      {message && !close.isPending && (
        <p className="text-xs text-muted-foreground" role="status">
          {message}
        </p>
      )}
      <Dialog open={isConfirming} onOpenChange={setIsConfirming}>
        <DialogContent>
          <DialogTitle>{t("preflightResults.killConfirmTitle", { count: 1 })}</DialogTitle>
          <DialogDescription>
            {t("preflightResults.killConfirmBody", { count: 1 })}
          </DialogDescription>
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setIsConfirming(false)}>
              {t("preflightResults.killConfirmCancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setIsConfirming(false);
                close.mutate();
              }}
            >
              {t("preflightResults.killConfirmAction", { count: 1 })}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
