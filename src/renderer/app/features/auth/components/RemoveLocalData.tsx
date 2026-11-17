import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { invoke } from "@/lib/ipc-client";

// For a shared computer: clears what the last candidate left, except uploads still pending.
export function RemoveLocalData() {
  const { t } = useTranslation();
  const remove = useMutation({
    mutationKey: ["app", "removeLocalData"],
    mutationFn: () => invoke("app.removeLocalData"),
  });

  if (remove.data) {
    return (
      <p className="text-center text-xs text-muted-foreground" role="status">
        {remove.data.keptUploads > 0
          ? t("login.removeDataKept", { count: remove.data.keptUploads })
          : t("login.removeDataDone")}
      </p>
    );
  }
  return (
    <button
      type="button"
      className="text-center text-xs text-muted-foreground underline"
      disabled={remove.isPending}
      onClick={() => {
        if (window.confirm(t("login.removeDataConfirm"))) remove.mutate();
      }}
    >
      {t("login.removeData")}
    </button>
  );
}
