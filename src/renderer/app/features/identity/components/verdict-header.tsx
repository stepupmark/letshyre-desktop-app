import { m } from "motion/react";
import { CheckDraw } from "@/components/motion";
import { cn } from "@/lib/cn";
import { duration, easeOut, fadeRise, pop } from "@/lib/motion";

// An ✕ that draws one stroke after the other, the counterpart of CheckDraw.
function CrossDraw({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      className={className}
    >
      {["M17 7 7 17", "M7 7l10 10"].map((d, index) => (
        <m.path
          key={d}
          d={d}
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: duration.base, ease: easeOut, delay: 0.1 + index * 0.08 }}
        />
      ))}
    </svg>
  );
}

// The outcome in words. Colour stays on the mark, so a failed check reads calm rather than alarming.
export function VerdictHeader({
  match,
  title,
  message,
}: {
  match: boolean;
  title: string;
  message: string;
}) {
  return (
    <div role="status" className="flex items-start gap-4 border-b px-6 py-5">
      <m.span
        aria-hidden
        variants={pop}
        initial="hidden"
        animate="shown"
        className={cn(
          "grid size-10 shrink-0 place-items-center rounded-full",
          match
            ? "bg-success text-on-media"
            : "border border-destructive-border bg-destructive-muted text-destructive",
        )}
      >
        {match ? <CheckDraw className="size-5" delay={0.1} /> : <CrossDraw className="size-5" />}
      </m.span>
      <m.div
        className="flex min-w-0 flex-col gap-1 pt-0.5"
        variants={fadeRise}
        initial="hidden"
        animate="shown"
      >
        <p className="text-base font-semibold text-foreground">{title}</p>
        <p className="max-w-prose text-sm text-pretty text-muted-foreground">{message}</p>
      </m.div>
    </div>
  );
}
