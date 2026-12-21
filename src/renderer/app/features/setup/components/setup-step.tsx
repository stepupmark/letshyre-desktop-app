import { CircleAlert } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import type { ReactNode } from "react";
import { PageTitle } from "@/components/page-title";
import { cn } from "@/lib/cn";
import { duration, easeOut } from "@/lib/motion";
import { SetupBack } from "./setup-back";

type Tone = "muted" | "success" | "error";

type SetupStepProps = {
  title: string;
  lead?: ReactNode;
  children: ReactNode;
  status?: ReactNode;
  statusTone?: Tone;
  leading?: ReactNode;
  // Beside the title: a status or a quick action for the whole page.
  aside?: ReactNode;
  // Replaces the button to the previous setup step, for a step with stages of its own.
  back?: ReactNode;
  // Something is running that going back would cut off.
  busy?: boolean;
  actions: ReactNode;
  // A refusal of the footer's own action, shown beside it so it never lands below the fold.
  error?: string | null;
  centered?: boolean;
};

const TONES: Record<Tone, string> = {
  muted: "text-muted-foreground",
  success: "font-medium text-success",
  error: "text-destructive",
};

export function SetupStep({
  title,
  lead,
  children,
  status,
  statusTone = "muted",
  leading,
  aside,
  back,
  busy = false,
  actions,
  error = null,
  centered = false,
}: SetupStepProps) {
  return (
    <div className="flex flex-1 flex-col">
      <div className={cn("flex flex-1 flex-col", centered && "justify-center pb-4")}>
        <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 basis-80">
            <PageTitle size="heading">{title}</PageTitle>
            {lead && <p className="mt-1 text-sm text-pretty text-muted-foreground">{lead}</p>}
          </div>
          {aside && <div className="flex shrink-0 flex-wrap items-center gap-2">{aside}</div>}
        </header>
        {children}
      </div>
      <footer className="sticky bottom-0 z-10 mt-6 -mb-7 flex flex-wrap items-center justify-end gap-x-3 gap-y-2.5 border-t bg-card pt-5 pb-7 [view-transition-name:setup-footer] sm:-mb-9 sm:pb-9 short:-mb-5 short:pb-5 [&_[data-slot=button]]:h-10 [&_[data-slot=button]]:px-4 [&_[data-slot=button].bg-background]:bg-subtle [&_[data-slot=button].bg-background:hover]:bg-subtle-hover [&_[data-slot=button].bg-primary]:px-5 [&_[data-slot=button]:active:not(:disabled,[aria-disabled=true])]:scale-[0.982] [[inert]_&]:[view-transition-name:none]">
        {error && (
          <p
            role="alert"
            className={cn(
              "me-auto flex min-w-48 flex-1 items-start gap-2 text-sm text-pretty text-destructive",
              leading && "basis-full",
            )}
          >
            <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            {error}
          </p>
        )}
        {leading ? (
          <div className="me-auto min-w-60 flex-1">{leading}</div>
        ) : (
          !error && (
            <div
              role="status"
              className={cn("me-auto flex min-w-0 items-center gap-2 text-sm", TONES[statusTone])}
            >
              <AnimatePresence mode="wait" initial={false}>
                <m.span
                  key={typeof status === "string" ? status : statusTone}
                  className="flex min-w-0 items-center gap-2"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, transition: { duration: duration.fast } }}
                  transition={{ duration: duration.base, ease: easeOut }}
                >
                  {status}
                </m.span>
              </AnimatePresence>
            </div>
          )
        )}
        <div className="flex shrink-0 items-center">{back ?? <SetupBack disabled={busy} />}</div>
        {actions}
      </footer>
    </div>
  );
}
