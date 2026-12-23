import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type RetakeVerifiedDialogProps = { open: boolean; onKeep: () => void; onRetake: () => void };

// A new photo replaces a verified one and can fail, so ask before dropping it.
export function RetakeVerifiedDialog({ open, onKeep, onRetake }: RetakeVerifiedDialogProps) {
  const { t } = useTranslation();
  const keep = useRef<HTMLButtonElement>(null);
  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onKeep()}>
      <AlertDialogContent className="p-6 data-[size=default]:sm:max-w-md" initialFocus={keep}>
        <AlertDialogTitle className="text-section font-semibold">
          {t("identity.retakeVerifiedTitle")}
        </AlertDialogTitle>
        <AlertDialogDescription className="text-base">
          {t("identity.retakeVerifiedBody")}
        </AlertDialogDescription>
        <div className="flex justify-end gap-3">
          <Button ref={keep} variant="outline" onClick={onKeep}>
            {t("identity.retakeVerifiedKeep")}
          </Button>
          <Button onClick={onRetake}>{t("identity.retakeVerifiedConfirm")}</Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
