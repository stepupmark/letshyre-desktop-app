import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { CheckDraw } from "@/components/motion";
import { cn } from "@/lib/cn";

export type CheckState = "done" | "current" | "waiting";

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
      className="divide-y border-y"
    >
      <LivenessCheck state={left}>{t("identity.turnLeft")}</LivenessCheck>
      <LivenessCheck state={right}>{t("identity.turnRight")}</LivenessCheck>
      <LivenessCheck state={framed}>{t("identity.faceInFrame")}</LivenessCheck>
    </ul>
  );
}

function LivenessCheck({ state, children }: { state: CheckState; children: ReactNode }) {
  return (
    <li
      className={cn(
        "flex items-center gap-3 py-4 transition-colors duration-(--duration-base) short:py-3",
        state === "current" ? "font-medium" : "text-muted-foreground",
      )}
    >
      <span aria-hidden className="grid size-5 shrink-0 place-items-center">
        {state === "done" ? (
          <CheckDraw className="size-5 text-success" />
        ) : (
          <span
            className={cn(
              "size-2 rounded-full",
              state === "current" ? "bg-brand" : "bg-faint-foreground/50",
            )}
          />
        )}
      </span>
      {children}
    </li>
  );
}
