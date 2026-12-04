import { m } from "motion/react";
import { cn } from "@/lib/cn";
import { duration, easeOut } from "@/lib/motion";

type FillProps = {
  // How full, from 0 to 1.
  amount: number;
  // false shows it full already, for a bar seen before in this run.
  play?: boolean;
  delay?: number;
  // The track: size, shape and empty colour.
  className?: string;
  // The filled part's colour.
  fillClassName?: string;
};

// A bar that fills from its start: progress, attempts, strength. Only scales, so it stays
// cheap at any size.
export function Fill({ amount, play = true, delay = 0, className, fillClassName }: FillProps) {
  return (
    <span aria-hidden className={cn("relative block overflow-hidden", className)}>
      <m.span
        className={cn("absolute inset-0 origin-left rtl:origin-right", fillClassName)}
        initial={play ? { scaleX: 0 } : false}
        animate={{ scaleX: Math.min(1, Math.max(0, amount)) }}
        transition={{ duration: duration.page, ease: easeOut, delay }}
      />
    </span>
  );
}
