import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type FactRowProps = {
  icon: ReactNode;
  label: ReactNode;
  children?: ReactNode;
  end?: ReactNode;
  className?: string;
};

// Side by side on a page, stacked in a dialog or at 200% text.
export function FactRow({ icon, label, children, end, className }: FactRowProps) {
  return (
    <div className="@container px-6">
      <div
        className={cn(
          "flex min-h-14 items-center gap-4 py-2 short:min-h-12.5 short:py-1",
          className,
        )}
      >
        <span className="grid w-6 shrink-0 place-items-center text-muted-foreground [&_svg]:size-5">
          {icon}
        </span>
        <div className="min-w-0 flex-1 @xl:flex @xl:items-center @xl:gap-4">
          <div className="font-medium wrap-anywhere @xl:w-44 @xl:shrink-0">{label}</div>
          <div className="min-w-0 text-sm text-muted-foreground @xl:flex-1">{children}</div>
        </div>
        {end}
      </div>
    </div>
  );
}
