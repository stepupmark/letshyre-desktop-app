import { CircleAlert } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import type { ReactNode } from "react";
import { PageTitle } from "@/components/page-title";
import { cn } from "@/lib/cn";
import { duration, easeOut } from "@/lib/motion";
import { useFocusHeading } from "@/lib/use-focus-heading";
import { SetupBack } from "./setup-back";

type Tone = "muted" | "success" | "error";

type SetupStepProps = {
  title: string;
  lead?: ReactNode;
  children?: ReactNode;
  status?: ReactNode;
  statusTone?: Tone;
  leading?: ReactNode;
  // Beside the title: a quick action for the whole page.
  aside?: ReactNode;
  // Replaces the button to the previous setup step, for a step with stages of its own.
  back?: ReactNode;
  // Something is running that going back would cut off.
  busy?: boolean;
  actions: ReactNode;
  // A refusal of the footer's own action, shown beside it so it never lands below the fold.
  error?: string | null;
  // For stages inside one step: which side the body comes from. The bars stay still.
  enter?: -1 | 0 | 1;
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
  enter = 0,
}: SetupStepProps) {
  useFocusHeading(enter !== 0);
  return (
    <div className="flex flex-1 flex-col">
      <m.div
        className="mx-auto w-full max-w-setup flex-1 px-4 pt-11 pb-6 sm:px-8 short:pt-5 short:pb-4 cramped:pt-3"
        initial={enter ? { opacity: 0, x: enter * 12 } : false}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: duration.slow, ease: easeOut }}
      >
        <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 short:mb-4.5 cramped:mb-3">
          <div className="min-w-0 flex-1 basis-64">
            <PageTitle size="step">{title}</PageTitle>
            {lead && <div className="mt-1 text-muted-foreground short:text-sm">{lead}</div>}
          </div>
          {aside && <div className="flex shrink-0 flex-wrap items-center gap-2">{aside}</div>}
        </header>
        {children}
      </m.div>
      <footer className="sticky bottom-0 z-10 border-t bg-card [view-transition-name:setup-footer] [[inert]_&]:[view-transition-name:none]">
        <div className="mx-auto flex min-h-18 w-full max-w-setup flex-wrap items-center justify-end gap-x-3 gap-y-2 px-4 py-2.5 sm:px-8 short:min-h-15.5 cramped:py-2">
          {error && (
            <p
              role="alert"
              className={cn(
                "me-auto flex min-w-48 flex-1 items-start gap-2 text-sm text-destructive",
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
                className={cn(
                  "flex min-w-0 flex-1 basis-40 items-center gap-2 text-sm",
                  TONES[statusTone],
                )}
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
          <div className="ms-auto flex flex-wrap items-center justify-end gap-x-3 gap-y-2">
            {back ?? <SetupBack disabled={busy} />}
            {actions}
          </div>
        </div>
      </footer>
    </div>
  );
}
