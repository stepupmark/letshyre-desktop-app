import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type StateHeaderProps = {
  tone: "neutral" | "danger" | "recording" | "warning" | "success";
  mark: ReactNode;
  text: ReactNode;
  children?: ReactNode;
};

export function StateHeader({ tone, mark, text, children }: StateHeaderProps) {
  return (
    <header
      className={cn(
        "flex min-h-14 shrink-0 items-center justify-between gap-4 rounded-t-xl border-b px-6 py-2 transition-colors duration-(--duration-base) short:min-h-12 short:py-1.5",
        tone === "recording" && "bg-destructive-muted",
        tone === "warning" && "bg-warning-muted",
        tone === "success" && "bg-success-muted",
      )}
    >
      <div
        role="status"
        className={cn(
          "flex min-w-0 items-center gap-2 font-medium [&>svg]:size-4.5 [&>svg]:shrink-0",
          (tone === "danger" || tone === "recording") && "text-destructive",
          tone === "warning" && "text-warning",
          tone === "success" && "text-success",
        )}
      >
        {mark}
        {text}
      </div>
      {children}
    </header>
  );
}
