import { useMutation, useQuery } from "@tanstack/react-query";
import { AnimatePresence, m } from "motion/react";
import { useTranslation } from "react-i18next";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { duration, easeOut } from "@/lib/motion";
import { diagnosticsMutation } from "../mutations/dashboard.mutations";
import { keystoreQuery } from "../queries/dashboard.queries";

// A keystore warning when the sign-in cannot be kept, and the diagnostics copy for support.
export function SupportFooter() {
  const { t } = useTranslation();
  const keystore = useQuery(keystoreQuery());
  const copy = useMutation(diagnosticsMutation());
  const label = copy.isSuccess ? t("dashboard.diagnosticsCopied") : t("dashboard.copyDiagnostics");

  return (
    <div className="flex flex-col gap-3">
      {keystore.data === false && (
        <Alert variant="destructive">
          <AlertDescription>{t("dashboard.keystoreUnavailable")}</AlertDescription>
        </Alert>
      )}
      <button
        type="button"
        className="min-h-6 self-start rounded-sm text-xs text-muted-foreground underline underline-offset-2 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring"
        aria-label={label}
        disabled={copy.isPending}
        onClick={() => copy.mutate()}
      >
        <AnimatePresence mode="wait" initial={false}>
          <m.span
            key={copy.isSuccess ? "copied" : "copy"}
            className="inline-block"
            initial={{ opacity: 0, y: 3 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: duration.fast } }}
            transition={{ duration: duration.base, ease: easeOut }}
          >
            {label}
          </m.span>
        </AnimatePresence>
      </button>
    </div>
  );
}
