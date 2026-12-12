import type { ReactNode } from "react";
import { DisplayMenu } from "@/features/display";
import { cn } from "@/lib/cn";
import { AccountMenu } from "./account-menu";

export function AccountBar({
  confirmLeave,
  className,
  children,
}: {
  confirmLeave?: (go: () => void) => void;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "mx-auto flex h-14 items-center justify-between gap-4 px-4 sm:h-16 sm:px-8 short:h-12",
        className,
      )}
    >
      <div className="flex items-center gap-6 self-stretch">
        <img src="/logo.png" alt="LetsHyre" className="h-6 w-auto" />
        {children}
      </div>
      <div className="flex items-center gap-2">
        <DisplayMenu />
        <span aria-hidden className="h-6 w-px bg-border" />
        <AccountMenu {...(confirmLeave && { confirmLeave })} />
      </div>
    </div>
  );
}
