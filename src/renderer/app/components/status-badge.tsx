import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";

type StatusBadgeProps = { tone: "success" | "danger" | "neutral"; children: ReactNode };

export function StatusBadge({ tone, children }: StatusBadgeProps) {
  return (
    <Badge
      className={cn(
        tone === "success" && "bg-success-muted text-success",
        tone === "danger" && "bg-band-low-muted text-band-low",
        tone === "neutral" && "bg-muted text-muted-foreground",
      )}
    >
      {children}
    </Badge>
  );
}
