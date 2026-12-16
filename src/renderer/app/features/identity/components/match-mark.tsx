import { m } from "motion/react";
import { CheckDraw } from "@/components/motion";
import { cn } from "@/lib/cn";
import { duration, easeOut, successSpring } from "@/lib/motion";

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
export function MatchMark({
  match,
  delay = 0,
  className,
}: {
  match: boolean;
  delay?: number;
  className?: string;
}) {
  return (
    <m.span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-full",
        match
          ? "bg-success text-on-media"
          : "border border-destructive-border bg-destructive-muted text-destructive",
        className,
      )}
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={match ? { ...successSpring, delay } : { duration: duration.slow, delay }}
    >
      {match ? (
        <CheckDraw className="size-1/2" delay={delay + 0.08} />
      ) : (
        <CrossDraw className="size-1/2" delay={delay + 0.08} />
      )}
    </m.span>
  );
}
