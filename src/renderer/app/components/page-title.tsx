import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

export function PageTitle({
  size = "step",
  className,
  children,
  ...props
}: ComponentProps<"h1"> & { size?: "page" | "step" | "notice" }) {
  return (
    <h1
      className={cn(
        "font-semibold text-balance",
        size === "page" && "text-[2.125rem] leading-[1.1] tracking-[-0.035em]",
        size === "step" && "text-[1.75rem] leading-tight tracking-[-0.025em]",
        size === "notice" && "text-xl tracking-tight",
        className,
      )}
      {...props}
    >
      {children}
    </h1>
  );
}
