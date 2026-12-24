import { DisplayMenu } from "@/features/display";
import { cn } from "@/lib/cn";
import { AccountMenu } from "./account-menu";

export function AccountBar({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "mx-auto flex h-15 items-center justify-between gap-4 px-4 sm:px-8 short:h-13.5",
        className,
      )}
    >
      <img src="/logo.png" alt="LetsHyre" className="h-5 w-auto" />
      <div className="flex items-center gap-1.5">
        <DisplayMenu compact />
        <AccountMenu />
      </div>
    </div>
  );
}
