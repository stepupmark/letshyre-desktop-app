import { m } from "motion/react";
import { CheckDraw } from "@/components/motion";
import { cn } from "@/lib/cn";
import { duration, easeOut } from "@/lib/motion";

// An ✕ that draws one stroke after the other, the counterpart of CheckDraw.
function CrossDraw({ className, delay }: { className?: string; delay: number }) {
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
          transition={{ duration: duration.base, ease: easeOut, delay: delay + index * 0.08 }}
        />
      ))}
    </svg>
  );
}

// Colour stays on the mark, so a failed check reads calm rather than alarming.
export function MatchMark({ match, play }: { match: boolean; play: boolean }) {
  return (
    <m.span
      aria-hidden
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-full border",
        match
          ? "border-success/15 bg-success-muted text-success"
          : "border-destructive-border bg-destructive-muted text-destructive",
      )}
      initial={play ? { opacity: 0, scale: 0.86 } : false}
      animate={{ opacity: 1, scale: 1 }}
      transition={{
        opacity: { duration: 0.32, ease: easeOut, delay: 0.13 },
        scale: { duration: 0.38, ease: easeOut, delay: 0.13 },
      }}
    >
      {match ? (
        <CheckDraw className="size-4.5" delay={play ? 0.19 : 0} drawFor={play ? 0.4 : 0} />
      ) : (
        <CrossDraw className="size-4.5" delay={play ? 0.19 : 0} />
      )}
    </m.span>
  );
}
