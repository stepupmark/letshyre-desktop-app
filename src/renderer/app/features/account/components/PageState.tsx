import { LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { PageTitle } from "@/components/ui/page-title";

export function LoadFailed({ onRetry, retrying }: { onRetry: () => void; retrying: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-start gap-4 rounded-xl border bg-card p-6">
      <p className="text-sm text-pretty">{t("account.loadFailed")}</p>
      <Button variant="outline" size="sm" disabled={retrying} onClick={onRetry}>
        {retrying && <LoaderCircle aria-hidden className="animate-spin" />}
        {t("account.retry")}
      </Button>
    </div>
  );
}

export function Block({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-xl bg-muted", className)} />;
}

export function PageHeader({
  title,
  lead,
  aside,
}: {
  title: string;
  lead?: string;
  aside?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
      <div className="flex max-w-[60ch] flex-col gap-2">
        <PageTitle size="page">{title}</PageTitle>
        {lead && <p className="text-pretty text-muted-foreground">{lead}</p>}
      </div>
      {aside}
    </header>
  );
}
