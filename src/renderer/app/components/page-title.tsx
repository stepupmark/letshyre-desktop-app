import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

export function PageTitle({
  size = "step",
  className,
  children,
  ...props
}: ComponentProps<"h1"> & { size?: "display" | "page" | "step" | "heading" | "notice" }) {
  return (
    <h1
      className={cn(
        size === "display" && "text-display",
        size === "page" && "text-page",
        size === "step" && "text-step",
        size === "heading" && "text-heading",
        size === "notice" && "text-section",
        className,
      )}
      {...props}
    >
      {children}
    </h1>
  );
}
