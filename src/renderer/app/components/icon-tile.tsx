import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

type IconTileProps = {
  icon: LucideIcon;
  tone?: "neutral" | "brand" | "success" | "warning" | "danger";
  className?: string;
};

export function IconTile({ icon: Icon, tone = "neutral", className }: IconTileProps) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-9.5 shrink-0 place-items-center rounded-md [&_svg]:size-5",
        tone === "neutral" && "bg-muted text-foreground",
        tone === "brand" && "bg-brand-muted text-brand-text",
        tone === "success" && "bg-success-muted text-success",
        tone === "warning" && "bg-warning-muted text-warning",
        tone === "danger" && "bg-destructive-muted text-destructive",
        className,
      )}
    >
      <Icon strokeWidth={1.75} />
    </span>
  );
}
