import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { SectionTitle } from "./section-title";

export function Panel({ className, ...props }: ComponentProps<"section">) {
  return <section className={cn("min-w-0 rounded-xl border bg-card", className)} {...props} />;
}

type PanelHeaderProps = { titleId?: string; title: ReactNode; children?: ReactNode };

export function PanelHeader({ titleId, title, children }: PanelHeaderProps) {
  return (
    <header className="flex min-h-15 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b px-6 py-2.5 short:min-h-12.5 short:py-1.5">
      <SectionTitle id={titleId} size="label">
        {title}
      </SectionTitle>
      {children}
    </header>
  );
}
