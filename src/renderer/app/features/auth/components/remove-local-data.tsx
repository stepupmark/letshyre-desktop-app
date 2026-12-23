import { useMutation } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { removeLocalDataMutation } from "../mutations/auth.mutations";

// For a shared computer: clears what the last candidate left, except uploads still pending.
export function RemoveLocalData() {
  const { t } = useTranslation();
  const [isConfirming, setIsConfirming] = useState(false);
  const cancel = useRef<HTMLButtonElement>(null);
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
      <Button
        variant="link"
        className="self-start px-0 font-normal text-muted-foreground hover:text-foreground"
        disabled={remove.isPending}
        onClick={() => setIsConfirming(true)}
      >
        {t("login.removeData")}
      </Button>
      <AlertDialog
        open={isConfirming}
        onOpenChange={(open) => {
          if (remove.isPending) return;
          if (!open) remove.reset();
          setIsConfirming(open);
        }}
      >
        <AlertDialogContent
          className="p-6 data-[size=default]:sm:max-w-md"
          initialFocus={cancel}
          aria-busy={remove.isPending}
        >
          <AlertDialogTitle className="text-section font-semibold">
            {t("login.removeDataTitle")}
          </AlertDialogTitle>
          <AlertDialogDescription className="text-base">
            {t("login.removeDataConfirm")}
          </AlertDialogDescription>
          {remove.isError && (
            <Alert variant="destructive">
              <AlertDescription>{t("login.removeDataFailed")}</AlertDescription>
            </Alert>
          )}
          <div className="flex justify-end gap-3">
            <Button
              ref={cancel}
              variant="outline"
              disabled={remove.isPending}
              onClick={() => {
                remove.reset();
                setIsConfirming(false);
              }}
            >
              {t("login.removeDataCancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={remove.isPending}
              onClick={() => remove.mutate(undefined, { onSuccess: () => setIsConfirming(false) })}
            >
              {t(remove.isPending ? "login.removeDataWorking" : "login.removeDataAction")}
            </Button>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
