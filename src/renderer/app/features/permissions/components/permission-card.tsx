import { Check, type LucideIcon } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { DoneMark } from "@/components/motion";
import { SectionTitle } from "@/components/section-title";
import { cn } from "@/lib/cn";
import { duration, easeOut, fadeRise, pop } from "@/lib/motion";

type PermissionCardProps = {
  icon: LucideIcon;
  name: string;
  desc: string;
  // Under the description, such as the device picker.
  detail?: ReactNode;
  proof?: ReactNode;
  state: ReactNode;
  // Changes when the state does, so the new one fades over the old.
  stateKey: string;
  note?: ReactNode;
  noteTone?: "error" | "info";
  done?: boolean;
};

export function PermissionCard({
  icon: Icon,
  name,
  desc,
  detail,
  proof,
  state,
  stateKey,
  note,
  noteTone = "error",
  done = false,
}: PermissionCardProps) {
  return (
    <m.li variants={fadeRise} className="rounded-xl border bg-card px-5 py-4 short:py-3">
      <div className="flex items-center gap-4">
        <span
          className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-lg border bg-muted text-muted-foreground transition-colors duration-(--duration-base)",
            done && "border-transparent bg-success-muted text-success",
          )}
        >
          <Icon aria-hidden className="size-5" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <SectionTitle size="label">{name}</SectionTitle>
          <p className="text-sm text-pretty text-muted-foreground">{desc}</p>
          {detail && <div className="mt-1.5">{detail}</div>}
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {proof}
          <AnimatePresence mode="wait" initial={false}>
            <m.div
              key={stateKey}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: duration.fast } }}
              transition={{ duration: duration.base, ease: easeOut }}
            >
              {state}
            </m.div>
          </AnimatePresence>
        </div>
      </div>
      {note && (
        <div
          className={cn(
            "mt-3 border-t ps-15 pt-3",
            noteTone === "error" && "border-destructive-border",
          )}
        >
          {note}
        </div>
      )}
    </m.li>
  );
}

// Plays only when access is granted on this visit; access from earlier just shows.
export function AllowedMark({ quiet }: { quiet: boolean }) {
  const { t } = useTranslation();
  if (quiet) {
    return (
      <span className="flex items-center gap-1.5 text-sm font-medium text-success">
        <span
          aria-hidden
          className="grid size-4 shrink-0 place-items-center rounded-full bg-success text-card"
        >
          <Check className="size-3" strokeWidth={3} />
        </span>
        {t("perm.allowedShort")}
      </span>
    );
  }
  return (
    <m.span
      variants={pop}
      initial="hidden"
      animate="shown"
      className="flex items-center gap-1.5 text-sm font-medium text-success"
    >
      <DoneMark className="size-4" />
      {t("perm.allowedShort")}
    </m.span>
  );
}
