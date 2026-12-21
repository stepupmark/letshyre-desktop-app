import { m } from "motion/react";
import { useId, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { DoneMark } from "@/components/motion";
import { SectionTitle } from "@/components/section-title";
import { cn } from "@/lib/cn";
import { spring } from "@/lib/motion";

export type CheckState = "done" | "current" | "waiting";

type LivenessCheckProps = {
  state: CheckState;
  detail: string;
  // How far a head turn has got, for the checks that have one.
  progress?: number | undefined;
  children: ReactNode;
};

function LivenessCheck({ state, detail, progress, children }: LivenessCheckProps) {
  return (
    <li className="flex items-start gap-3 py-3 short:py-2">
      <span className="mt-0.5 grid size-4 shrink-0 place-items-center">
        {state === "done" ? (
          <DoneMark className="size-4" />
        ) : (
          <span
            aria-hidden
            className={cn(
              "size-4 rounded-full border-2 transition-colors duration-(--duration-base)",
              state === "current" ? "border-brand" : "border-input",
            )}
          />
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span
          className={cn(
            "text-sm font-medium transition-colors duration-(--duration-base)",
            state === "done" && "text-success",
            state === "waiting" && "text-muted-foreground",
          )}
        >
          {children}
        </span>
        {state !== "done" && (
          <span className="text-sm text-pretty text-muted-foreground">{detail}</span>
        )}
        {state !== "done" && progress !== undefined && (
          <span
            aria-hidden
            className="mt-1.5 h-1 w-full max-w-48 overflow-hidden rounded-full bg-muted"
          >
            <m.span
              className="block h-full origin-left rounded-full bg-brand rtl:origin-right"
              initial={false}
              animate={{ scaleX: Math.min(Math.max(progress, 0), 1) }}
              transition={spring}
            />
          </span>
        )}
      </span>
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
  const titleId = useId();
  const states = [left, right, framed];

  return (
    <section aria-labelledby={titleId} className="flex flex-col rounded-xl border bg-card px-5">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b pt-4 pb-3 short:pt-3 short:pb-2">
        <SectionTitle id={titleId} size="label">
          {t("identity.checksTitle")}
        </SectionTitle>
        <span className="text-sm text-muted-foreground tabular-nums">
          {t("identity.checksCount", {
            count: states.filter((state) => state === "done").length,
            total: states.length,
          })}
        </span>
      </div>
      <ul className="flex flex-col divide-y">
        <LivenessCheck state={left} detail={t("identity.turnLeftDetail")} progress={reach.left}>
          {t("identity.turnLeft")}
        </LivenessCheck>
        <LivenessCheck state={right} detail={t("identity.turnRightDetail")} progress={reach.right}>
          {t("identity.turnRight")}
        </LivenessCheck>
        <LivenessCheck state={framed} detail={t("identity.faceInFrameDetail")}>
          {t("identity.faceInFrame")}
        </LivenessCheck>
      </ul>
    </section>
  );
}
