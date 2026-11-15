import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "h-10 w-full min-w-0 rounded-md border border-input bg-card px-3 text-sm outline-none placeholder:text-faint-foreground focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-ring disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive-border",
        className,
      )}
      {...props}
    />
  );
}
