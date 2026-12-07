import { CloudOff, LoaderCircle, RotateCw, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { PageTitle } from "@/components/page-title";
import { StatusIcon } from "@/components/status-screen";

export function PageMessage({
  icon,
  title,
  body,
  action,
}: {
  icon: LucideIcon;
  title: ReactNode;
  body: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border bg-card p-5">
      <StatusIcon tone="neutral" icon={icon} />
      <div className="flex min-w-48 flex-1 flex-col gap-0.5">
        {title}
        <p className="text-sm text-pretty text-muted-foreground">{body}</p>
      </div>
      {action}
    </div>
  );
}

export function LoadFailed({ onRetry, retrying }: { onRetry: () => void; retrying: boolean }) {
  const { t } = useTranslation();
  return (
    <PageMessage
      icon={CloudOff}
      title={<p className="font-medium">{t("account.loadFailedTitle")}</p>}
      body={t("account.loadFailed")}
      action={
        <Button variant="outline" size="sm" disabled={retrying} onClick={onRetry}>
          {retrying ? (
            <LoaderCircle aria-hidden className="animate-spin" />
          ) : (
            <RotateCw aria-hidden />
          )}
          {t("account.retry")}
        </Button>
      }
    />
  );
}

export function Loading({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="status" className="flex flex-col gap-6">
      <span className="sr-only">{label}</span>
      {children}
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
