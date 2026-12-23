import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

export function SectionTitle({
  as: Heading = "h2",
  size = "section",
  className,
  children,
  ...props
}: ComponentProps<"h2"> & { as?: "h2" | "h3"; size?: "section" | "label" }) {
  return (
    <Heading
      className={cn(
        size === "section" && "text-section",
        size === "label" && "text-label",
        className,
      )}
      {...props}
    >
      {children}
    </Heading>
  );
}
