import type { LucideIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

// A short message that is not an error: a warning, a confirmation or a plain note.
const TONES = {
  warning: {
    box: "border-warning/40 bg-warning-muted",
    icon: "text-warning",
    title: "text-warning",
  },
  success: { box: "bg-card", icon: "text-success", title: "text-foreground" },
  info: { box: "bg-card", icon: "text-muted-foreground", title: "text-foreground" },
} as const;

type NoticeProps = Omit<ComponentProps<"div">, "title"> & {
  tone: keyof typeof TONES;
  icon: LucideIcon;
  title?: ReactNode;
};

export function Notice({ tone, icon: Icon, title, className, children, ...props }: NoticeProps) {
  const colours = TONES[tone];
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-lg border px-4 py-3 text-sm",
        colours.box,
        className,
      )}
      {...props}
    >
      <Icon aria-hidden className={cn("mt-0.5 size-4 shrink-0", colours.icon)} />
      <div className="flex min-w-0 flex-col gap-0.5 text-pretty">
        {title && <p className={cn("font-semibold", colours.title)}>{title}</p>}
        <div className={title ? "text-foreground" : cn("font-medium", colours.title)}>
          {children}
        </div>
      </div>
    </div>
  );
}
