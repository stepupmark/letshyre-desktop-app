import { CircleCheck, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { FactRow } from "@/components/fact-row";

type PermissionRowProps = {
  icon: LucideIcon;
  name: string;
  desc: string;
  picker?: ReactNode;
  action: ReactNode;
  note?: ReactNode;
};

export function PermissionRow({
  icon: Icon,
  name,
  desc,
  picker,
  action,
  note,
}: PermissionRowProps) {
  return (
    <li className="border-t first:border-t-0">
      <FactRow
        icon={<Icon aria-hidden strokeWidth={1.75} />}
        label={name}
        end={<div className="flex min-w-24 justify-end">{action}</div>}
        className="min-h-22 short:min-h-19"
      >
        {picker && <div className="mb-1 max-w-72 text-foreground empty:hidden">{picker}</div>}
        <p>{desc}</p>
      </FactRow>
      {note && <div className="ps-16 pe-6 pb-4 text-sm">{note}</div>}
    </li>
  );
}

export function GrantedMark() {
  const { t } = useTranslation();
  return (
    <span className="inline-flex items-center gap-2 text-sm font-medium text-success">
      {t("perm.granted")}
      <CircleCheck aria-hidden strokeWidth={1.75} className="size-5" />
    </span>
  );
}
