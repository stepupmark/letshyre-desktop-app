import { ChevronRight, RotateCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { PageTitle } from "@/components/page-title";
import { BrokenPathArt } from "@/components/status-art";
import { StatusFigureScreen } from "@/components/status-figure-screen";
import { StatusText } from "@/components/status-screen";

// i18n may be what failed, so every string has its English fallback.
export function CrashScreen({ error }: { error: unknown }) {
  const { t } = useTranslation();

  return (
    <StatusFigureScreen figure={<BrokenPathArt />}>
      <StatusText
        title={
          <PageTitle size="notice">
            {t("common.errorTitle", "This screen stopped working")}
          </PageTitle>
        }
      >
        {t("common.errorBody", "Reload it to try again. You’ll stay on your current step.")}
      </StatusText>
      <div className="grid grid-cols-2 gap-3">
        <Button size="lg" onClick={() => window.location.reload()}>
          <RotateCw aria-hidden />
          {t("common.reload", "Reload page")}
        </Button>
        <Button size="lg" variant="outline" onClick={() => window.location.assign("/")}>
          {t("common.home", "Back to start")}
        </Button>
      </div>
      {import.meta.env.DEV && error instanceof Error && (
        <details className="group border-t pt-4 text-sm">
          <summary className="flex min-h-6 cursor-pointer list-none items-center gap-1.5 rounded-md text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring">
            <ChevronRight aria-hidden className="size-4 group-open:rotate-90 rtl:-scale-x-100" />
            {t("common.errorDetails", "Technical details")}
          </summary>
          <pre className="mt-3 max-h-32 overflow-auto rounded-lg border bg-muted px-3 py-2 font-mono text-sm whitespace-pre-wrap">
            {error.stack ?? error.message}
          </pre>
        </details>
      )}
    </StatusFigureScreen>
  );
}
