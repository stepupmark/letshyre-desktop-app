import { useId, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { DoneMark } from "@/components/motion";
import { SectionTitle } from "@/components/section-title";
import { cn } from "@/lib/cn";

export type CheckState = "done" | "current" | "waiting";

function LivenessCheck({
  state,
  detail,
  children,
}: {
  state: CheckState;
  detail: string;
  children: ReactNode;
}) {
  return (
    <li className="flex items-start gap-3 py-3">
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
      <span className="flex min-w-0 flex-col gap-0.5">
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
      </span>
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
  const titleId = useId();
  const states = [left, right, framed];

  return (
    <section aria-labelledby={titleId} className="flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b pt-1 pb-3">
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
      <ul className="flex flex-col divide-y border-b">
        <LivenessCheck state={left} detail={t("identity.turnLeftDetail")}>
          {t("identity.turnLeft")}
        </LivenessCheck>
        <LivenessCheck state={right} detail={t("identity.turnRightDetail")}>
          {t("identity.turnRight")}
        </LivenessCheck>
        <LivenessCheck state={framed} detail={t("identity.faceInFrameDetail")}>
          {t("identity.faceInFrame")}
        </LivenessCheck>
      </ul>
    </section>
  );
}
