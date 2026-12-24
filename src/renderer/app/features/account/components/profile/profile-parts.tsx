import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { SectionTitle } from "@/components/section-title";

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t py-6 first:border-t-0 first:pt-0 last:pb-0">
      <SectionTitle size="label" className="mb-3.5">
        {title}
      </SectionTitle>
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
    <div className="min-w-0 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={empty ? "text-faint-foreground" : "wrap-anywhere"}>
        {empty ? t("profilePage.notGiven") : children}
      </dd>
    </div>
  );
}

export function Facts({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Section title={title}>
      <dl className="flex flex-col gap-3">{children}</dl>
    </Section>
  );
}

export function Chips({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((item) => (
        <li key={item} className="rounded-lg border px-3.5 py-1.5 text-sm">
          {item}
        </li>
      ))}
    </ul>
  );
}
