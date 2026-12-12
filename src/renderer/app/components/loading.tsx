import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Loading({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div role="status">
      <span className="sr-only">{label}</span>
      <div aria-hidden className={cn("flex flex-col gap-6", className)}>
        {children}
      </div>
    </div>
  );
}
