import { CircleAlert, CircleCheck, CircleDashed, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/cn";
import type { Check } from "../lib/check";

const ICONS = { good: CircleCheck, warn: TriangleAlert, bad: CircleAlert, unknown: CircleDashed };

// A passed check is one short line; anything else takes the full width and says what to do.
export function CheckRow({ label, detail, value, status, fix }: Check) {
  const Icon = ICONS[status];
  const passed = status === "good";
  return (
    <li className={cn("flex flex-col gap-1.5 border-t py-3", !passed && "col-span-full")}>
      <div className="flex items-center justify-between gap-4">
        <span className={cn(!passed && "font-semibold")}>{label}</span>
        <span
          className={cn(
            "flex shrink-0 items-center gap-1.5 font-figures text-sm font-medium",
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
      {!passed && (
        <>
          <p className="max-w-prose text-sm text-muted-foreground">{detail}</p>
          {fix && <div className="max-w-prose text-sm">{fix}</div>}
        </>
      )}
    </li>
  );
}
