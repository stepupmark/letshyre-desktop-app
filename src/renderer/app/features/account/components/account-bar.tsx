import { DisplayMenu } from "@/features/display";
import { cn } from "@/lib/cn";
import { AccountMenu } from "./account-menu";

export function AccountBar({
  confirmLeave,
  className,
}: {
  confirmLeave?: (go: () => void) => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:h-16 sm:px-8 3xl:max-w-7xl",
        className,
      )}
    >
      <img src="/logo.png" alt="LetsHyre" className="h-6 w-auto" />
      <div className="flex items-center gap-2">
        <DisplayMenu />
        <span aria-hidden className="h-6 w-px bg-border" />
        <AccountMenu {...(confirmLeave && { confirmLeave })} />
      </div>
    </div>
  );
}
