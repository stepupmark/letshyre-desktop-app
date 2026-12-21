import { m } from "motion/react";
import { duration, easeOut } from "@/lib/motion";

// A tick that draws itself: the confirmation for something that just succeeded. Size and
// colour come from className (size-*, text-*).
export function CheckDraw({
  className,
  delay = 0,
  drawFor = duration.base,
}: {
  className?: string;
  delay?: number;
  drawFor?: number;
}) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <m.path
        d="M20 6 9 17l-5-5"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: drawFor, ease: easeOut, delay }}
      />
    </svg>
  );
}
