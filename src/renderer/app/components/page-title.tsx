import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

// page: the signed-in pages. step: setup and interview steps. notice: short centred states.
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
        size === "page" && "text-[1.75rem] leading-tight tracking-[-0.02em]",
        size === "step" && "text-2xl tracking-tight",
        size === "notice" && "text-xl tracking-tight",
        className,
      )}
      {...props}
    >
      {children}
    </h1>
  );
}
