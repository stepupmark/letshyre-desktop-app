import {
  BatteryMedium,
  Camera,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  Gauge,
  HardDrive,
  Mic,
  Monitor,
  Upload,
} from "lucide-react";
import { cn } from "@/lib/cn";
import type { Check, CheckId } from "../lib/check";

const ICONS = {
  camera: Camera,
  microphone: Mic,
  screen: Monitor,
  uplink: Upload,
  speed: Gauge,
  power: BatteryMedium,
  disk: HardDrive,
} as const satisfies Record<CheckId, unknown>;

const STATES = { good: CircleCheck, warn: CircleAlert, bad: CircleAlert, unknown: CircleDashed };

export function CheckRow({ id, label, value, status, fix }: Check) {
  const Icon = ICONS[id];
  const State = STATES[status];
  const problem = status === "warn" || status === "bad";
  return (
    <li className="flex min-h-12.5 items-center gap-3.5 border-t py-3 text-sm first:border-t-0 short:min-h-11 short:py-2">
      <Icon
        aria-hidden
        strokeWidth={1.75}
        className={cn(
          "size-4.5 shrink-0 text-muted-foreground",
          status === "warn" && "text-warning",
          status === "bad" && "text-destructive",
        )}
      />
      <div className="min-w-0 flex-1">
        <p className="font-medium">{label}</p>
        {problem && fix && <div className="text-note text-muted-foreground">{fix}</div>}
      </div>
      <span
        className={cn(
          "flex shrink-0 items-center gap-3 font-figures",
          status === "warn" && "text-warning",
          status === "bad" && "text-destructive",
          status === "unknown" && "text-muted-foreground",
        )}
      >
        {value}
        <State
          aria-hidden
          strokeWidth={1.75}
          className={cn("size-4.5", status === "good" && "text-success", !value && "text-input")}
        />
      </span>
    </li>
  );
}
