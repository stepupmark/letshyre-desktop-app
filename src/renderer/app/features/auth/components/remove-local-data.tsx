import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { removeLocalDataMutation } from "../mutations/auth.mutations";

// For a shared computer: clears what the last candidate left, except uploads still pending.
export function RemoveLocalData() {
  const { t } = useTranslation();
  const [isConfirming, setIsConfirming] = useState(false);
  const remove = useMutation(removeLocalDataMutation());

  if (remove.data) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        {remove.data.keptUploads > 0
          ? t("login.removeDataKept", { count: remove.data.keptUploads })
          : t("login.removeDataDone")}
      </p>
    );
  }
  return (
    <>
      <button
        type="button"
        className="min-h-8 rounded-sm text-start text-sm text-muted-foreground underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring"
        disabled={remove.isPending}
        onClick={() => setIsConfirming(true)}
      >
        {t("login.removeData")}
      </button>
      <Dialog open={isConfirming} onOpenChange={setIsConfirming}>
        <DialogContent role="alertdialog">
          <DialogTitle>{t("login.removeDataTitle")}</DialogTitle>
          <DialogDescription>{t("login.removeDataConfirm")}</DialogDescription>
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setIsConfirming(false)}>
              {t("login.removeDataCancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setIsConfirming(false);
                remove.mutate();
              }}
            >
              {t("login.removeDataAction")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
