import { CircleCheck, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { IconTile } from "@/components/icon-tile";

export type PermissionTone = "idle" | "checking" | "granted" | "blocked";

type PermissionRowProps = {
  icon: LucideIcon;
  name: string;
  desc: string;
  tone: PermissionTone;
  picker?: ReactNode;
  action: ReactNode;
  note?: ReactNode;
};

export function PermissionRow({
  icon,
  name,
  desc,
  tone,
  picker,
  action,
  note,
}: PermissionRowProps) {
  return (
    <li className="border-t px-6 py-4 first:border-t-0">
      <div className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-3 short:min-h-11">
        <IconTile
          icon={icon}
          tone={tone === "granted" ? "brand" : tone === "blocked" ? "danger" : "neutral"}
          className="transition-colors duration-(--duration-slow)"
        />
        <div className="min-w-0 flex-1 basis-48">
          <p className="font-medium">{name}</p>
          <p className="text-sm text-muted-foreground">{desc}</p>
        </div>
        {picker && <div className="w-54 min-w-0">{picker}</div>}
        <div className="flex min-w-24 justify-end">{action}</div>
      </div>
      {note && <div className="mt-2 ps-13.5 text-sm">{note}</div>}
    </li>
  );
}

export function GrantedMark() {
  const { t } = useTranslation();
  return (
    <span className="inline-flex items-center gap-2 text-sm font-medium text-success">
      <CircleCheck aria-hidden className="size-4.5" />
      {t("perm.granted")}
    </span>
  );
}
