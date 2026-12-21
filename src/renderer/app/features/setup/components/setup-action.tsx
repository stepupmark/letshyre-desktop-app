import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

// The larger buttons of the setup footer.
export function SetupAction({
  variant = "default",
  className,
  ...props
}: ComponentProps<typeof Button>) {
  return (
    <Button
      variant={variant}
      className={cn(
        "h-10 press px-4",
        variant === "default" && "px-5",
        variant === "outline" && "bg-subtle hover:bg-subtle-hover",
        className,
      )}
      {...props}
    />
  );
}
