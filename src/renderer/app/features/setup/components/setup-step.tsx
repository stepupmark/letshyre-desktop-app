import { AnimatePresence, m } from "motion/react";
import type { ReactNode } from "react";
import { PageTitle } from "@/components/ui/page-title";
import { cn } from "@/lib/cn";
import { duration, easeOut } from "@/lib/motion";

type Tone = "muted" | "success" | "error";

type SetupStepProps = {
  title: string;
  lead?: ReactNode;
  children: ReactNode;
  // What's left before Continue works, said next to the buttons that need it.
  status?: ReactNode;
  statusTone?: Tone;
  // Takes the status line's place when the footer holds a control, like an agreement box.
  leading?: ReactNode;
  actions: ReactNode;
};

const TONES: Record<Tone, string> = {
  muted: "text-muted-foreground",
  success: "font-medium text-success",
  error: "text-destructive",
};

// Every setup step: a title, the step itself, and a footer that stays in reach.
export function SetupStep({
  title,
  lead,
  children,
  status,
  statusTone = "muted",
  leading,
  actions,
}: SetupStepProps) {
  return (
    <div className="flex flex-col gap-6">
      <header className="flex max-w-[60ch] flex-col gap-2">
        <PageTitle>{title}</PageTitle>
        {lead && <p className="text-pretty text-muted-foreground">{lead}</p>}
      </header>
      {children}
      <footer className="sticky bottom-0 -mx-6 -mb-6 flex flex-wrap items-center justify-end gap-3 border-t bg-background px-6 py-4">
        {leading ? (
          <div className="me-auto min-w-0">{leading}</div>
        ) : (
          <div
            role="status"
            className={cn("me-auto flex min-w-0 items-center gap-2 text-sm", TONES[statusTone])}
          >
            {/* A changed status fades over the old one so the change is noticed. The status
                element itself stays, so screen readers still hear it. */}
            <AnimatePresence mode="wait" initial={false}>
              <m.span
                key={typeof status === "string" ? status : statusTone}
                className="flex min-w-0 items-center gap-2"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: duration.instant } }}
                transition={{ duration: duration.quick, ease: easeOut }}
              >
                {status}
              </m.span>
            </AnimatePresence>
          </div>
        )}
        {actions}
      </footer>
    </div>
  );
}
