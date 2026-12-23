import { m } from "motion/react";
import { cn } from "@/lib/cn";
import { pop } from "@/lib/motion";
import { CheckDraw } from "./check-draw";

export function DoneMark({ className }: { className?: string }) {
  return (
    <m.span
      aria-hidden
      variants={pop}
      initial="hidden"
      animate="shown"
      className={cn(
        "grid shrink-0 place-items-center rounded-full bg-success text-card",
        className,
      )}
    >
      <CheckDraw className="size-[70%]" delay={0.08} />
    </m.span>
  );
}
