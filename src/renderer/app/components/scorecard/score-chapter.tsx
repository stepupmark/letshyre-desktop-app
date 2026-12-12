import type { ReactNode } from "react";
import { SectionTitle } from "@/components/section-title";

export function ScoreChapter({
  id,
  title,
  hint,
  children,
}: {
  id: string;
  title: ReactNode;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="grid gap-6 border-t pt-10 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-12"
    >
      <div className="flex flex-col gap-1">
        <SectionTitle id={id}>{title}</SectionTitle>
        {hint && <p className="text-sm text-pretty text-muted-foreground">{hint}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
