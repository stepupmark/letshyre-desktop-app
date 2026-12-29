import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { IconTile } from "@/components/icon-tile";
import { SectionTitle } from "@/components/section-title";

type ChapterProps = {
  id: string;
  icon: LucideIcon;
  title: string;
  hint: string;
  action?: ReactNode;
  children: ReactNode;
};

export function Chapter({ id, icon, title, hint, action, children }: ChapterProps) {
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-4">
      <header className="flex items-start gap-3">
        <IconTile icon={icon} tone="brand" className="size-10 rounded-xl" />
        <div className="min-w-0 flex-1">
          <SectionTitle id={id} tabIndex={-1} className="scroll-mt-20 text-brand-text outline-none">
            {title}
          </SectionTitle>
          <p className="text-sm text-muted-foreground">{hint}</p>
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

type SubHeadingProps = { as?: "h2" | "h3"; icon: LucideIcon; children: ReactNode };

export function SubHeading({ as = "h3", icon, children }: SubHeadingProps) {
  return (
    <SectionTitle as={as} size="label" className="flex items-center gap-2 text-sm text-brand-text">
      <IconTile icon={icon} tone="brand" className="size-6 [&_svg]:size-3.5" />
      {children}
    </SectionTitle>
  );
}
