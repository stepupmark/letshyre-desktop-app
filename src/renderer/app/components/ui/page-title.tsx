import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

// page: the signed-in pages. step: setup and interview steps. notice: short centred states.
const SIZES = {
  page: "text-[1.75rem] leading-tight tracking-[-0.02em]",
  step: "text-2xl tracking-tight",
  notice: "text-xl tracking-tight",
} as const;

export function PageTitle({
  size = "step",
  className,
  children,
  ...props
}: ComponentProps<"h1"> & { size?: keyof typeof SIZES }) {
  return (
    <h1 className={cn("font-semibold text-balance", SIZES[size], className)} {...props}>
      {children}
    </h1>
  );
}
