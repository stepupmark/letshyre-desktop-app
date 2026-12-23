import { createContext, use, type ReactNode } from "react";
import { createPortal } from "react-dom";

export const StageSlotContext = createContext<HTMLElement | null>(null);

// Each step draws into the stage from inside its own page. The stage itself stays mounted, so
// it never moves and its list ticks off once.
export function StageSlot({ children }: { children: ReactNode }) {
  const slot = use(StageSlotContext);
  return slot && createPortal(children, slot);
}
