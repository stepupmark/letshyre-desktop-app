import type { ComponentProps } from "react";
import { clsx } from "cn";

export function PageTitle({
  size = "step",
  className,
  children,
  ...props
}: ComponentProps<"h1"> & { size?: "page" | "step" | "heading" | "notice" }) {
  return (
    <h1
      // clsx, not cn: the merger doesn't know the type tokens and would drop one next to a colour.
      className={clsx(
        "text-balance",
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
