import { useMutation, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Alert } from "@/components/ui/alert";
import { invoke } from "@/lib/ipc-client";

// A keystore warning when the sign-in cannot be kept, and the diagnostics copy for support.
export function SupportFooter() {
  const { t } = useTranslation();
  const keystore = useQuery({
    queryKey: ["app", "keystore"],
    queryFn: () => invoke("app.keystore"),
    staleTime: "static",
  });
  const copy = useMutation({
    mutationKey: ["app", "diagnostics"],
    mutationFn: () => invoke("app.diagnostics"),
  });

  return (
    <div className="flex flex-col gap-3">
      {keystore.data === false && <Alert>{t("dashboard.keystoreUnavailable")}</Alert>}
      <button
        type="button"
        className="self-start text-xs text-muted-foreground underline"
        disabled={copy.isPending}
        onClick={() => copy.mutate()}
      >
        {copy.isSuccess ? t("dashboard.diagnosticsCopied") : t("dashboard.copyDiagnostics")}
      </button>
    </div>
  );
}
