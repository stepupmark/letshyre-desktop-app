import { m } from "motion/react";
import { createContext, use, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { duration, easeOut } from "@/lib/motion";

export const StageSlotContext = createContext<HTMLElement | null>(null);

// Each step draws into the stage from inside its own page. The stage itself stays mounted, so
// it never moves and its list ticks off once.
export function StageSlot({ children }: { children: ReactNode }) {
  const slot = use(StageSlotContext);
  return (
    slot &&
    createPortal(
      <m.div
        className="flex w-full flex-col items-center"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: duration.slow, ease: easeOut }}
      >
        {children}
      </m.div>,
      slot,
    )
  );
}
