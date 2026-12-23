import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

// A size container, so text-display fits the panel rather than the window.
export function Stage({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("@container min-w-0 bg-surface-tint", className)} {...props} />;
}
