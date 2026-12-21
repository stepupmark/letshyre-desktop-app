import {
  AppWindow,
  CameraOff,
  MonitorX,
  ScanFace,
  Smartphone,
  SunDim,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useId, type ReactNode } from "react";
import { SectionTitle } from "@/components/section-title";
import { cn } from "@/lib/cn";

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

export function RuleList({
  title,
  tone,
  items,
  children,
}: {
  title: string;
  tone: "strike" | "warning";
  items: readonly { key: string; icon: LucideIcon; text: string }[];
  // The limits that go with these rules, under the list.
  children?: ReactNode;
}) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="flex flex-col border-b">
      <SectionTitle id={titleId} size="label" className="flex items-center gap-2 border-b pb-2.5">
        <span
          aria-hidden
          className={cn("size-2 rounded-full", tone === "strike" ? "bg-destructive" : "bg-warning")}
        />
        {title}
      </SectionTitle>
      <ul className="flex flex-col gap-2 py-3">
        {items.map(({ key, icon: Icon, text }) => (
          <li key={key} className="flex items-start gap-3 text-sm text-pretty">
            <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            {text}
          </li>
        ))}
      </ul>
      {children && (
        <div className="mt-auto flex flex-col gap-2 border-t py-3 text-sm text-pretty text-muted-foreground">
          {children}
        </div>
      )}
    </section>
  );
}
