import { Check } from "lucide-react";
import { m } from "motion/react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import { spring } from "@/lib/motion";

export type CheckState = "done" | "current" | "waiting";

type LivenessCheckProps = {
  state: CheckState;
  // How far a head turn has got, for the checks that have one.
  progress?: number | undefined;
  children: ReactNode;
};

function LivenessCheck({ state, progress, children }: LivenessCheckProps) {
  return (
    <li
      className={cn(
        "relative inline-flex h-8 items-center gap-1.5 overflow-hidden rounded-full border px-3 text-xs font-medium transition-colors duration-(--duration-base)",
        state === "done" && "border-success/15 bg-success-muted text-success",
        state === "current" && "border-primary/40 bg-card",
        state === "waiting" && "bg-subtle text-muted-foreground",
      )}
    >
      {state === "done" ? (
        <Check aria-hidden className="size-3.5" strokeWidth={2.2} />
      ) : (
        <span
          aria-hidden
          className={cn("size-1.5 rounded-full", state === "current" ? "bg-brand" : "bg-input")}
        />
      )}
      {children}
      {state === "current" && progress !== undefined && (
        <m.span
          aria-hidden
          className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-brand rtl:origin-right"
          initial={false}
          animate={{ scaleX: Math.min(Math.max(progress, 0), 1) }}
          transition={spring}
        />
      )}
    </li>
  );
}

type LivenessChecksProps = {
  left: CheckState;
  right: CheckState;
  framed: CheckState;
  reach: { left: number; right: number };
};

export function LivenessChecks({ left, right, framed, reach }: LivenessChecksProps) {
  const { t } = useTranslation();
  const done = [left, right, framed].filter((state) => state === "done").length;
  return (
    <ul
      aria-label={t("identity.checksCount", { count: done, total: 3 })}
      className="flex flex-wrap items-center justify-center gap-2"
    >
      <LivenessCheck state={left} progress={reach.left}>
        {t("identity.turnLeft")}
      </LivenessCheck>
      <LivenessCheck state={right} progress={reach.right}>
        {t("identity.turnRight")}
      </LivenessCheck>
      <LivenessCheck state={framed}>{t("identity.faceInFrame")}</LivenessCheck>
    </ul>
  );
}
