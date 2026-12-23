import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";

export type CheckState = "done" | "current" | "waiting";

type LivenessCheckProps = {
  state: CheckState;
  children: ReactNode;
};

function LivenessCheck({ state, children }: LivenessCheckProps) {
  return (
    <li
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors duration-(--duration-base)",
        state === "done" && "border-success/15 bg-success-muted text-success",
        state === "current" && "bg-card",
        state === "waiting" && "bg-subtle text-muted-foreground",
      )}
    >
      {state === "done" && <Check aria-hidden className="size-3.5" strokeWidth={2.2} />}
      {children}
    </li>
  );
}

type LivenessChecksProps = {
  left: CheckState;
  right: CheckState;
  framed: CheckState;
};

export function LivenessChecks({ left, right, framed }: LivenessChecksProps) {
  const { t } = useTranslation();
  const done = [left, right, framed].filter((state) => state === "done").length;
  return (
    <ul
      aria-label={t("identity.checksCount", { count: done, total: 3 })}
      className="flex flex-wrap items-center justify-center gap-2"
    >
      <LivenessCheck state={left}>{t("identity.turnLeft")}</LivenessCheck>
      <LivenessCheck state={right}>{t("identity.turnRight")}</LivenessCheck>
      <LivenessCheck state={framed}>{t("identity.faceInFrame")}</LivenessCheck>
    </ul>
  );
}
