import {
  AppWindow,
  Camera,
  CameraOff,
  Check,
  DoorClosed,
  MonitorX,
  ScanFace,
  Smartphone,
  SunDim,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { useId } from "react";
import { SectionTitle } from "@/components/section-title";
import { cn } from "@/lib/cn";

export const DO_RULES = [
  { key: "light", icon: SunDim },
  { key: "alone", icon: DoorClosed },
  { key: "camera", icon: Camera },
  { key: "window", icon: AppWindow },
] as const;

export const STRIKE_RULES = [
  { key: "window", icon: AppWindow },
  { key: "people", icon: Users },
  { key: "devices", icon: Smartphone },
  { key: "apps", icon: MonitorX },
] as const;

export const WARNING_RULES = [
  { key: "faceFrame", icon: ScanFace },
  { key: "lighting", icon: SunDim },
  { key: "cameraPause", icon: CameraOff },
] as const;

type Rule = { key: string; icon: LucideIcon; text: string };

export function RuleCard({
  title,
  tone,
  items,
}: {
  title: string;
  tone: "do" | "dont";
  items: Rule[];
}) {
  const titleId = useId();
  const Mark = tone === "do" ? Check : X;
  return (
    <section aria-labelledby={titleId} className="rounded-xl border bg-subtle p-5">
      <div className="mb-4 flex items-center gap-2.5">
        <span
          aria-hidden
          className={cn(
            "grid size-6 shrink-0 place-items-center rounded-[0.4375rem]",
            tone === "do"
              ? "bg-success-muted text-success"
              : "bg-destructive-muted text-destructive",
          )}
        >
          <Mark className="size-3.5" strokeWidth={2.2} />
        </span>
        <h2 id={titleId} className="text-[0.9rem] font-semibold tracking-[-0.01em]">
          {title}
        </h2>
      </div>
      <ul className="flex flex-col gap-3 text-[0.84rem] leading-normal text-pretty">
        {items.map(({ key, text }) => (
          <li key={key} className="flex items-start gap-2.5">
            <Mark
              aria-hidden
              strokeWidth={2}
              className={cn(
                "mt-0.75 size-4 shrink-0",
                tone === "do" ? "text-success" : "text-destructive",
              )}
            />
            {text}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function RuleList({
  title,
  tone,
  items,
}: {
  title: string;
  tone: "strike" | "warning";
  items: Rule[];
}) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2">
      <SectionTitle id={titleId} size="label" className="flex items-center gap-2">
        <span
          aria-hidden
          className={cn("size-2 rounded-full", tone === "strike" ? "bg-destructive" : "bg-warning")}
        />
        {title}
      </SectionTitle>
      <ul className="flex flex-col gap-2">
        {items.map(({ key, icon: Icon, text }) => (
          <li key={key} className="flex items-start gap-3 text-sm text-pretty">
            <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            {text}
          </li>
        ))}
      </ul>
    </section>
  );
}
