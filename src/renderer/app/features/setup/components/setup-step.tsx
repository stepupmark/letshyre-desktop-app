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
  // Replaces the link to the previous setup step, for a step with stages of its own.
  back?: ReactNode;
  actions: ReactNode;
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
  back,
  actions,
}: SetupStepProps) {
  return (
    <div className="flex flex-col gap-4 has-data-fill:flex-1">
      <header className="flex flex-col gap-1">
        {back ?? <SetupBack />}
        <PageTitle>{title}</PageTitle>
        {lead && <p className="text-pretty text-muted-foreground">{lead}</p>}
      </header>
      {children}
      <footer className="sticky bottom-0 z-10 -mx-6 -mb-4 flex flex-wrap items-center justify-end gap-3 border-t bg-background px-6 py-3">
        {leading ? (
          <div className="me-auto min-w-0">{leading}</div>
        ) : (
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
        )}
        {actions}
      </footer>
    </div>
  );
}
