import { useMutation } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { leaveMutation } from "../mutations/setup.mutations";

// Asks before the account menu takes the candidate out of setup, then runs `go` once main has
// ended it, so the next page's step guard lets them in.
export function LeaveSetupDialog({ go, onStay }: { go: (() => void) | null; onStay: () => void }) {
  const { t } = useTranslation();
  const stay = useRef<HTMLButtonElement>(null);
  const leave = useMutation({ ...leaveMutation(), onSuccess: () => go?.() });

  return (
    <Dialog open={go !== null} onOpenChange={(open) => !open && !leave.isPending && onStay()}>
      <DialogContent showCloseButton={false} initialFocus={stay}>
        <DialogTitle>{t("setupMenu.leaveTitle")}</DialogTitle>
        <DialogDescription>{t("setupMenu.leaveBody")}</DialogDescription>
        <div className="flex justify-end gap-3">
          <Button ref={stay} variant="outline" disabled={leave.isPending} onClick={onStay}>
            {t("setupMenu.stay")}
          </Button>
          <Button variant="destructive" disabled={leave.isPending} onClick={() => leave.mutate()}>
            {leave.isPending && <LoaderCircle aria-hidden className="animate-spin" />}
            {t("setupMenu.leave")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
