import { Check, CircleAlert, type LucideIcon } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { SectionTitle } from "@/components/section-title";
import { cn } from "@/lib/cn";
import { duration, easeOut } from "@/lib/motion";

export type PermissionTone = "idle" | "checking" | "granted" | "blocked";

type PermissionRowProps = {
  icon: LucideIcon;
  name: string;
  desc: string;
  tone: PermissionTone;
  detail?: ReactNode;
  action: ReactNode;
  note?: ReactNode;
};

export function PermissionRow({
  icon: Icon,
  name,
  desc,
  tone,
  detail,
  action,
  note,
}: PermissionRowProps) {
  return (
    <li className="py-5 short:py-4">
      <div className="flex items-start gap-4">
        <Icon
          aria-hidden
          className={cn(
            "mt-0.5 size-5 shrink-0 text-muted-foreground transition-colors duration-(--duration-slow)",
            tone === "granted" && "text-success",
            tone === "blocked" && "text-destructive",
          )}
        />
        <div className="min-w-0 flex-1">
          <SectionTitle size="label">{name}</SectionTitle>
          <p className="mt-0.5 text-sm text-muted-foreground">{desc}</p>
          {detail && <div className="mt-2.5">{detail}</div>}
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <m.div
            key={tone}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: duration.fast } }}
            transition={{ duration: duration.base, ease: easeOut }}
            className="flex min-h-9 shrink-0 items-center gap-3"
          >
            {action}
          </m.div>
        </AnimatePresence>
      </div>
      {note && <div className="mt-3 ps-9 text-sm">{note}</div>}
    </li>
  );
}

export function GrantedMark() {
  const { t } = useTranslation();
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-success">
      <Check aria-hidden className="size-4" />
      {t("perm.granted")}
    </span>
  );
}

export function BlockedMark() {
  const { t } = useTranslation();
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-destructive">
      <CircleAlert aria-hidden className="size-4" />
      {t("perm.blocked")}
    </span>
  );
}
