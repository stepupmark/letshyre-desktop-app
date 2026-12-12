import {
  AppWindow,
  CameraOff,
  Keyboard,
  MonitorX,
  ScanFace,
  Smartphone,
  SunDim,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { SectionTitle } from "@/components/section-title";
import { Kbd } from "@/components/ui/kbd";
import { emergencyKeys } from "@/lib/emergency-keys";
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
}: {
  title: string;
  tone: "strike" | "warning";
  items: readonly { key: string; icon: LucideIcon; text: string }[];
}) {
  return (
    <section className="flex flex-col rounded-xl border bg-card">
      <SectionTitle
        size="label"
        className={cn(
          "flex items-center gap-2 rounded-t-xl border-b px-4 py-2.5",
          tone === "strike"
            ? "bg-destructive-muted text-destructive"
            : "bg-warning-muted text-warning",
        )}
      >
        <span
          aria-hidden
          className={cn("size-2 rounded-full", tone === "strike" ? "bg-destructive" : "bg-warning")}
        />
        {title}
      </SectionTitle>
      <ul className="flex flex-col gap-1.5 px-4 py-3">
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

export function Limit({ value, children }: { value: ReactNode; children: ReactNode }) {
  return (
    <li className="flex flex-col gap-1 rounded-lg border bg-card p-3">
      <span className="text-2xl font-semibold tracking-tight tabular-nums">{value}</span>
      <span className="text-sm leading-snug text-pretty text-muted-foreground">{children}</span>
    </li>
  );
}

export function EmergencyNote() {
  const { t } = useTranslation();
  // The keys are drawn as key caps inside the translated sentence.
  const [before = "", after = ""] = t("interviewWindow.emergency", { keys: "\u0000" }).split(
    "\u0000",
  );
  const keys = emergencyKeys().split(" + ");
  return (
    <p className="flex items-start gap-2 text-sm text-pretty text-muted-foreground">
      <Keyboard aria-hidden className="mt-1 size-4 shrink-0" />
      <span className="leading-7">
        {before}
        <span className="inline-flex flex-wrap items-center gap-1 align-middle">
          {keys.map((key) => (
            <Kbd key={key}>{key}</Kbd>
          ))}
        </span>
        {after}
      </span>
    </p>
  );
}
