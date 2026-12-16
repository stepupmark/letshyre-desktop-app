import { CircleAlert, CircleCheck, CircleDashed, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type CheckStatus = "good" | "warn" | "bad" | "unknown";

export type Check = {
  id: string;
  label: string;
  detail: string;
  value: string;
  status: CheckStatus;
  fix?: ReactNode;
};

const ICONS = { good: CircleCheck, warn: TriangleAlert, bad: CircleAlert, unknown: CircleDashed };

export function CheckupRow({ label, detail, value, status, fix }: Check) {
  const Icon = ICONS[status];
  return (
    <li className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
      <div className="flex items-start justify-between gap-4 text-sm">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="font-medium text-foreground">{label}</span>
          <span className="text-pretty text-muted-foreground">{detail}</span>
        </div>
        <span
          className={cn(
            "flex shrink-0 items-center gap-1.5 font-medium tabular-nums",
            status === "good" && "text-success",
            status === "warn" && "text-warning",
            status === "bad" && "text-destructive",
            status === "unknown" && "text-muted-foreground",
          )}
        >
          <Icon aria-hidden className="size-4" />
          {value}
        </span>
      </div>
      {fix && status !== "good" && (
        <div className="rounded-lg bg-muted px-3 py-2 text-sm text-pretty text-foreground">
          {fix}
        </div>
      )}
    </li>
  );
}
