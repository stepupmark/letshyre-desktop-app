import { Check, type LucideIcon } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import { duration, easeOut } from "@/lib/motion";

export type PermissionTone = "idle" | "checking" | "granted" | "blocked";

type PermissionCardProps = {
  icon: LucideIcon;
  name: string;
  desc: string;
  tone: PermissionTone;
  // Beside the name once access is live, such as "Live" for the camera.
  meta?: string;
  // Under the description, such as the device picker.
  detail?: ReactNode;
  proof?: ReactNode;
  state: ReactNode;
  // Changes when the state does, so the new one fades over the old.
  stateKey: string;
  note?: ReactNode;
  // Rows enter one after another, 50ms apart, on the first visit only.
  order: number;
  play: boolean;
};

export function PermissionCard({
  icon: Icon,
  name,
  desc,
  tone,
  meta,
  detail,
  proof,
  state,
  stateKey,
  note,
  order,
  play,
}: PermissionCardProps) {
  return (
    <li
      style={play ? { animationDelay: `${order * 50}ms` } : undefined}
      className={cn(
        "rounded-xl border px-4 py-4 transition-[background-color,border-color] duration-(--duration-slow) ease-(--ease-out) sm:px-5 short:py-3",
        play && "animate-item-reveal",
        tone === "idle" && "bg-subtle",
        tone === "checking" && "border-foreground/20 bg-card",
        tone === "granted" && "border-foreground/10 bg-card",
        tone === "blocked" && "border-destructive-border bg-card",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3.5 sm:flex-nowrap">
        <div className="flex min-w-0 flex-1 items-start gap-3.5 sm:items-center">
          <span className="relative shrink-0">
            {tone === "checking" && (
              <span
                aria-hidden
                className="absolute inset-0 animate-pulse-ring rounded-[0.625rem] border border-foreground"
              />
            )}
            <span
              className={cn(
                "relative flex size-11 items-center justify-center rounded-[0.625rem] border bg-card transition-colors duration-(--duration-slow) ease-(--ease-out)",
                tone === "granted" && "border-success/15 bg-success-muted text-success",
                tone === "blocked" &&
                  "border-destructive-border bg-destructive-muted text-destructive",
              )}
            >
              <Icon aria-hidden className="size-5" strokeWidth={1.65} />
            </span>
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[0.9rem] font-medium">{name}</h2>
              {meta && tone === "granted" && (
                <span className="font-mono text-[0.75rem] text-success">{meta}</span>
              )}
            </div>
            <p className="mt-0.5 text-[0.8125rem] leading-snug text-pretty text-muted-foreground">
              {desc}
            </p>
            {detail && <div className="mt-2">{detail}</div>}
          </div>
        </div>
        <div className="ms-auto flex shrink-0 items-center gap-3">
          <AnimatePresence initial={false}>
            {proof && (
              <m.div
                initial={{ opacity: 0, x: 6, scale: 0.96 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, transition: { duration: duration.fast } }}
                transition={{ duration: 0.3, ease: easeOut }}
              >
                {proof}
              </m.div>
            )}
          </AnimatePresence>
          <AnimatePresence mode="wait" initial={false}>
            <m.div
              key={stateKey}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: duration.fast } }}
              transition={{ duration: duration.base, ease: easeOut }}
              className="flex items-center gap-2"
            >
              {state}
            </m.div>
          </AnimatePresence>
        </div>
      </div>
      {note && (
        <div
          className={cn(
            "mt-3 border-t pt-3 text-[0.8rem]",
            tone === "blocked" && "border-destructive-border",
          )}
        >
          {note}
        </div>
      )}
    </li>
  );
}

export function GrantedPill() {
  const { t } = useTranslation();
  return (
    <span className="inline-flex h-8 items-center gap-1.5 rounded-full border border-success/15 bg-success-muted px-3 text-xs font-medium text-success">
      <Check aria-hidden className="size-3.5" strokeWidth={2.2} />
      {t("perm.granted")}
    </span>
  );
}

export function BlockedPill() {
  const { t } = useTranslation();
  return (
    <span className="inline-flex h-8 items-center gap-1.5 rounded-full border border-destructive-border bg-destructive-muted px-3 text-xs font-medium text-destructive">
      <span aria-hidden className="size-1.5 rounded-full bg-destructive" />
      {t("perm.blocked")}
    </span>
  );
}
