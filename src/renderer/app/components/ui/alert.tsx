import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

export function Alert({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      role="alert"
      className={cn(
        "rounded-md border border-destructive-border bg-destructive-soft px-3 py-2 text-sm text-destructive",
        className,
      )}
      {...props}
    />
  );
}
