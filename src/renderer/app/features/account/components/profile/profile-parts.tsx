import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { SectionTitle } from "@/components/section-title";
import { cn } from "@/lib/cn";

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <SectionTitle size="label">{title}</SectionTitle>
      {children}
    </section>
  );
}

// A fact that may be missing; a gap reads "Not given" rather than disappearing.
export function Fact({ label, children }: { label: string; children: ReactNode }) {
  const { t } = useTranslation();
  const empty =
    children === null || children === undefined || children === "" || children === false;
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={empty ? "text-sm text-faint-foreground" : "text-sm wrap-anywhere"}>
        {empty ? t("profilePage.notGiven") : children}
      </dd>
    </div>
  );
}

export function Panel({
  title,
  list,
  children,
}: {
  title: string;
  list?: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 border-t pt-5 first:border-t-0 first:pt-0">
      <SectionTitle size="label">{title}</SectionTitle>
      <dl className={cn("flex flex-col gap-3.5", list)}>{children}</dl>
    </section>
  );
}

export function Chips({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {items.map((item) => (
        <li key={item} className="rounded-md border bg-card px-2.5 py-1 text-sm">
          {item}
        </li>
      ))}
    </ul>
  );
}
