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
  const content = (
    <>
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-1 basis-96 flex-col gap-1">
          <PageTitle>{title}</PageTitle>
          {lead && <p className="text-pretty text-muted-foreground">{lead}</p>}
        </div>
        {aside && <div className="flex shrink-0 flex-wrap items-center gap-2">{aside}</div>}
      </header>
      {children}
    </>
  );

  return (
    <div className="flex flex-1 flex-col gap-4">
      {centered ? (
        <div className="flex flex-1 flex-col justify-center gap-5 pt-1 pb-4 sm:pb-10 short:pb-4">
          {content}
        </div>
      ) : (
        content
      )}
      <footer className="sticky bottom-0 z-10 -mx-4 mt-auto -mb-4 flex flex-wrap items-center justify-end gap-3 border-t bg-background px-4 py-3 [view-transition-name:setup-footer] sm:-mx-8 sm:px-8 short:py-2 [&_[data-slot=button]]:h-11 [&_[data-slot=button]]:px-5 [&_[data-slot=button]]:text-base short:[&_[data-slot=button]]:h-10 [[inert]_&]:[view-transition-name:none]">
        <div className="flex shrink-0 items-center">{back ?? <SetupBack disabled={busy} />}</div>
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
          <div className="me-auto min-w-0">{leading}</div>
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
        {actions}
      </footer>
    </div>
  );
}
