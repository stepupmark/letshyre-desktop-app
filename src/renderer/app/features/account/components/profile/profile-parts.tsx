import type { LucideIcon } from "lucide-react";
import { useId, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { IconTile } from "@/components/icon-tile";
import { Panel } from "@/components/panel";
import { SectionTitle } from "@/components/section-title";

type FactsProps = { title: string; icon: LucideIcon; children: ReactNode };

export function Facts({ title, icon: Icon, children }: FactsProps) {
  const titleId = useId();
  return (
    <Panel aria-labelledby={titleId} className="p-5">
      <SectionTitle id={titleId} className="flex items-center gap-2 text-brand-text">
        <Icon aria-hidden className="size-4 shrink-0" />
        {title}
      </SectionTitle>
      <dl className="mt-5 flex flex-col gap-4">{children}</dl>
    </Panel>
  );
}

type FactProps = { icon: LucideIcon; label: string; children: ReactNode };

export function Fact({ icon, label, children }: FactProps) {
  const { t } = useTranslation();
  const empty =
    children === null || children === undefined || children === "" || children === false;
  return (
    <div className="relative min-w-0 ps-11 text-sm">
      {/* Inside <dt>, because a row of a <dl> may only hold dt and dd. */}
      <dt className="text-note text-muted-foreground">
        <IconTile icon={icon} className="absolute start-0 top-0 size-8 rounded-lg [&_svg]:size-4" />
        {label}
      </dt>
      <dd className={empty ? "text-faint-foreground" : "font-medium wrap-anywhere"}>
        {empty ? t("profilePage.notGiven") : children}
      </dd>
    </div>
  );
}

type PayCardProps = { icon: LucideIcon; label: string; value: string | null };

export function PayCard({ icon, label, value }: PayCardProps) {
  const { t } = useTranslation();
  return (
    <Panel className="flex items-center gap-4 p-5 max-lg:gap-3 max-lg:p-4">
      <IconTile icon={icon} tone="brand" className="size-12 rounded-xl max-lg:size-10" />
      <dl className="min-w-0">
        <dt className="text-sm text-muted-foreground">{label}</dt>
        {value ? (
          <dd dir="ltr" className="text-section">
            {value}
          </dd>
        ) : (
          <dd className="text-faint-foreground">{t("profilePage.notGiven")}</dd>
        )}
      </dl>
    </Panel>
  );
}
