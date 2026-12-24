import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

// The usual account page: one centred column on the grey canvas.
export function PageBody({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "mx-auto flex max-w-account flex-col gap-4 px-4 pt-11 pb-16 sm:px-8 short:gap-3 short:pt-5 short:pb-8",
        className,
      )}
      {...props}
    />
  );
}
