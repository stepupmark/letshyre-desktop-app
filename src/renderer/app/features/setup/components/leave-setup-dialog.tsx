import { useIsMutating, useMutation } from "@tanstack/react-query";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { Spinner } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useSessionResync } from "@/features/session";
import { leaveMutation } from "../mutations/setup.mutations";
import { setupKeys } from "../queries/setup.queries";
import { useShownStep } from "../hooks/use-shown-step";

// Asks before the account menu takes the candidate out of setup, then runs `go` once main has
// ended it, so the next page's step guard lets them in.
export function LeaveSetupDialog({ go, onStay }: { go: (() => void) | null; onStay: () => void }) {
  const { t } = useTranslation();
  const stay = useRef<HTMLButtonElement>(null);
  const step = useShownStep();
  const resync = useSessionResync();
  // Leaving while the interview is starting would race the lock.
  const isStarting = useIsMutating({ mutationKey: setupKeys.advance() }) > 0;
  const giveUp = () => {
    onStay();
    void resync();
  };
  const leave = useMutation({
    ...leaveMutation(),
    onSuccess: ({ ok }) => (ok ? go?.() : giveUp()),
    onError: giveUp,
  });

  return (
    <Dialog open={go !== null} onOpenChange={(open) => !open && !leave.isPending && onStay()}>
      <DialogContent showCloseButton={false} initialFocus={stay}>
        <DialogTitle>{t("setupMenu.leaveTitle")}</DialogTitle>
        <DialogDescription>{t("setupMenu.leaveBody")}</DialogDescription>
        <div className="flex justify-end gap-3">
          <Button ref={stay} variant="outline" disabled={leave.isPending} onClick={onStay}>
            {t("setupMenu.stay")}
          </Button>
          <Button
            variant="destructive"
            disabled={leave.isPending || isStarting}
            onClick={() => step && leave.mutate(step)}
          >
            <Spinner show={leave.isPending} />
            {t("setupMenu.leave")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
