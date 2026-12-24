import { CircleCheck, CircleDashed, CircleDot } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";

export type CheckState = "done" | "current" | "waiting";

const ICONS = { done: CircleCheck, current: CircleDot, waiting: CircleDashed };

type LivenessChecksProps = {
  left: CheckState;
  right: CheckState;
  framed: CheckState;
  headTurnDeclined: boolean;
};

export function LivenessChecks({ left, right, framed, headTurnDeclined }: LivenessChecksProps) {
  const { t } = useTranslation();
  const turns = [
    { state: left, label: "identity.turnLeft" },
    { state: right, label: "identity.turnRight" },
  ] as const;
  const checks = [
    ...(headTurnDeclined ? [] : turns),
    { state: framed, label: "identity.faceInFrame" },
  ] as const;
  const done = checks.filter(({ state }) => state === "done").length;
  return (
    <ul
      aria-label={t("identity.checksCount", { count: done, total: checks.length })}
      className="mt-5 flex flex-col gap-4 border-t pt-5 short:mt-3 short:gap-2.5 short:pt-3"
    >
      {checks.map(({ state, label }) => {
        const Icon = ICONS[state];
        return (
          <li
            key={label}
            className={cn(
              "flex items-center gap-3 short:text-sm",
              state === "current" && "font-semibold",
              state === "waiting" && "text-muted-foreground",
            )}
          >
            <Icon
              aria-hidden
              strokeWidth={1.75}
              className={cn(
                "size-5 shrink-0",
                state === "done" && "text-success",
                state === "current" && "text-brand",
              )}
            />
            {t(label)}
          </li>
        );
      })}
    </ul>
  );
}
