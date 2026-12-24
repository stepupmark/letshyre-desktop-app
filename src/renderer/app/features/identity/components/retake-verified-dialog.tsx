import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "@/components/confirm-dialog";

type RetakeVerifiedDialogProps = { open: boolean; onKeep: () => void; onRetake: () => void };

// A new photo replaces a verified one and can fail, so ask before dropping it.
export function RetakeVerifiedDialog({ open, onKeep, onRetake }: RetakeVerifiedDialogProps) {
  const { t } = useTranslation();
  return (
    <ConfirmDialog
      open={open}
      title={t("identity.retakeVerifiedTitle")}
      body={t("identity.retakeVerifiedBody")}
      cancelLabel={t("identity.retakeVerifiedKeep")}
      confirmLabel={t("identity.retakeVerifiedConfirm")}
      onCancel={onKeep}
      onConfirm={onRetake}
    />
  );
}
