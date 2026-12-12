import type { ComponentProps } from "react";
import { clsx } from "cn";

export function SectionTitle({
  as: Heading = "h2",
  size = "section",
  className,
  children,
  ...props
}: ComponentProps<"h2"> & { as?: "h2" | "h3"; size?: "step" | "section" | "label" }) {
  return (
    <Heading
      className={clsx(
        size === "step" && "text-step",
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
