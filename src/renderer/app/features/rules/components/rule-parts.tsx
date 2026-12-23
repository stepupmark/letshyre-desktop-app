import {
  AppWindow,
  Camera,
  CameraOff,
  DoorClosed,
  LogOut,
  MonitorX,
  ScanFace,
  Smartphone,
  SunDim,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useId } from "react";
import { SectionTitle } from "@/components/section-title";
import { cn } from "@/lib/cn";

// `at` is the rule's place on the room plan, in percent of its width and height.
export const DO_RULES = [
  { key: "light", icon: SunDim, at: [12, 10] },
  { key: "alone", icon: DoorClosed, at: [88, 12] },
  { key: "camera", icon: Camera, at: [50, 7] },
  { key: "window", icon: AppWindow, at: [37, 42] },
] as const;

export const STRIKE_RULES = [
  { key: "window", icon: LogOut, at: [50, 42] },
  { key: "people", icon: Users, at: [22, 88] },
  { key: "devices", icon: Smartphone, at: [12, 62] },
  { key: "apps", icon: MonitorX, at: [63, 42] },
] as const;

export const WARNING_RULES = [
  { key: "faceFrame", icon: ScanFace },
  { key: "lighting", icon: SunDim },
  { key: "cameraPause", icon: CameraOff },
] as const;

type Rule = { key: string; icon: LucideIcon; text: string };

type RuleListProps = {
  title: string;
  tone: "do" | "strike" | "warning";
  items: Rule[];
};

export function RuleList({ title, tone, items }: RuleListProps) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2.5">
      <SectionTitle id={titleId} size="label">
        {title}
      </SectionTitle>
      <ul className="flex flex-col gap-2">
        {items.map(({ key, icon: Icon, text }) => (
          <li key={key} className="flex items-start gap-3">
            <Icon
              aria-hidden
              className={cn(
                "mt-1 size-4 shrink-0",
                tone === "do" && "text-brand-text",
                tone === "strike" && "text-destructive",
                tone === "warning" && "text-warning",
              )}
            />
            {text}
          </li>
        ))}
      </ul>
    </section>
  );
}
