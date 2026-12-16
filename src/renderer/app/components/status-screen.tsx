import type { LucideIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

export function StatusIcon({
  icon: Icon,
  tone,
  className,
}: {
  icon: LucideIcon;
  tone: "danger" | "neutral";
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-10 shrink-0 place-items-center rounded-lg border",
        tone === "danger" && "border-destructive-border bg-destructive-muted text-destructive",
        tone === "neutral" && "border-border bg-muted text-muted-foreground",
        className,
      )}
    >
      <Icon className="size-5" />
    </span>
  );
}

// A whole window given to one message: a crash, a missing page, an interview that cannot render.
// It stays free of providers and motion, since what failed may be one of them.
export function StatusScreen({ children, className, ...props }: ComponentProps<"div">) {
  return (
    <main className="grid min-h-screen grid-rows-[auto_1fr] bg-background">
      <header className="px-6 py-5 sm:px-8">
        <img src="/logo.png" alt="LetsHyre" className="h-6 w-auto" />
      </header>
      <div className="grid place-items-center px-6 pb-[12vh]">
        <div
          className={cn(
            "flex w-full max-w-md flex-col items-start gap-5 rounded-xl border bg-card p-8",
            className,
          )}
          {...props}
        >
          {children}
        </div>
      </div>
    </main>
  );
}

export function StatusText({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      {title}
      <p className="text-pretty text-muted-foreground">{children}</p>
    </div>
  );
}

export function StatusActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap gap-3 pt-1">{children}</div>;
}
