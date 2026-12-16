import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

type RetakeVerifiedDialogProps = { open: boolean; onKeep: () => void; onRetake: () => void };

// A new photo replaces a verified one and can fail, so ask before dropping it.
export function RetakeVerifiedDialog({ open, onKeep, onRetake }: RetakeVerifiedDialogProps) {
  const { t } = useTranslation();
  const keep = useRef<HTMLButtonElement>(null);
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onKeep()}>
      <DialogContent showCloseButton={false} initialFocus={keep}>
        <DialogTitle>{t("identity.retakeVerifiedTitle")}</DialogTitle>
        <DialogDescription>{t("identity.retakeVerifiedBody")}</DialogDescription>
        <div className="flex justify-end gap-3">
          <Button ref={keep} variant="outline" onClick={onKeep}>
            {t("identity.retakeVerifiedKeep")}
          </Button>
          <Button onClick={onRetake}>{t("identity.retakeVerifiedConfirm")}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
