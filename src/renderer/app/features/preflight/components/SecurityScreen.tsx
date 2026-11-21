import { useMutation } from "@tanstack/react-query";
import { LoaderCircle, RefreshCw } from "lucide-react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useAdvance } from "@/features/setup";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { runPreflight } from "../api/preflight.api";
import { CheckCard } from "./CheckCard";
import { PageTitle } from "@/components/ui/page-title";

export function SecurityScreen() {
  const { t } = useTranslation();
  const scan = useMutation({ mutationKey: ["preflight", "run"], mutationFn: runPreflight });
  const { advance, refusalKey, isPending } = useAdvance("permissions");
  const { mutate: rescan } = scan;

  useEffect(() => rescan(), [rescan]);

  const result = scan.data;
  const failing = result?.verdicts.filter((verdict) => verdict.status !== "pass").length ?? 0;
  const hasUnverified = result?.verdicts.some((verdict) => verdict.status === "unverified");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <PageTitle>{t("preflight.title")}</PageTitle>
        <p className="text-muted-foreground">{t("preflight.sub")}</p>
      </div>

      {scan.isPending && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <LoaderCircle aria-hidden className="size-4 animate-spin" />
          {t("preflight.runningDiagnostics")}
        </p>
      )}

      {result && (
        <>
          <p className="text-sm font-medium" role="status">
            {result.canProceed
              ? t("preflightResults.allPassed")
              : hasUnverified
                ? t("preflightResults.someUnverified", { rescan: t("preflight.rescan") })
                : t("preflightResults.summaryNeedAttention", { count: failing })}
          </p>
          <ul className="grid gap-3 sm:grid-cols-2">
            {result.verdicts.map((verdict) => (
              <CheckCard key={verdict.id} verdict={verdict} onClosed={() => rescan()} />
            ))}
          </ul>
        </>
      )}

      {scan.isError && <Alert>{t("preflightResults.unknownError")}</Alert>}
      {refusalKey && <Alert>{t(refusalKey)}</Alert>}

      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="outline" disabled={scan.isPending} onClick={() => rescan()}>
          <RefreshCw aria-hidden />
          {t("preflight.rescan")}
        </Button>
        <Button
          disabled={!result?.canProceed || isPending || scan.isPending}
          onClick={() => advance(() => rescan())}
        >
          {t("languageSelection.continue")}
        </Button>
      </div>
    </div>
  );
}
