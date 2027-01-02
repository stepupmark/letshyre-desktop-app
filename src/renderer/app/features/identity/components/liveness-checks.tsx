import { Check, MoveLeft, MoveRight, ScanFace } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";

export type CheckState = "done" | "current" | "waiting";

type LivenessChecksProps = {
  left: CheckState;
  right: CheckState;
  framed: CheckState;
  headTurnDeclined: boolean;
};

export function LivenessChecks({ left, right, framed, headTurnDeclined }: LivenessChecksProps) {
  const { t } = useTranslation();
  const turns = [
    { state: left, label: "identity.turnLeft", icon: MoveLeft },
    { state: right, label: "identity.turnRight", icon: MoveRight },
  ] as const;
  const checks = [
    ...(headTurnDeclined ? [] : turns),
    { state: framed, label: "identity.faceInFrame", icon: ScanFace },
  ] as const;
  const done = checks.filter(({ state }) => state === "done").length;
  return (
    <ul
      aria-label={t("identity.checksCount", { count: done, total: checks.length })}
      className="flex min-h-19.25 flex-col justify-center gap-1 border-t p-3 short:min-h-16.25 short:gap-0 short:p-2"
    >
      {checks.map(({ state, label, icon }) => {
        const Icon = state === "done" ? Check : icon;
        return (
          <li
            key={label}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 transition-colors duration-(--duration-base) short:py-1.5 short:text-sm",
              state === "current" && "bg-brand-muted font-medium",
              state === "waiting" && "text-muted-foreground",
            )}
          >
            <span
              aria-hidden
              className={cn(
                "grid size-7 shrink-0 place-items-center rounded-full transition-colors duration-(--duration-base) short:size-6",
                state === "done" && "bg-success text-card",
                state === "current" && "bg-primary text-primary-foreground",
                state === "waiting" && "bg-muted",
              )}
            >
              <Icon className="size-4" strokeWidth={state === "done" ? 2.5 : 2} />
            </span>
            {t(label)}
          </li>
        );
      })}
    </ul>
  );
}
