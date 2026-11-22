import { AnimatePresence, m } from "motion/react";
import type { ReactNode } from "react";
import { spring } from "@/lib/motion";
import { useLeavingProps } from "./leaving";

type CollapseProps = { open: boolean; className?: string | undefined; children: ReactNode };

// Opens to its content's height and closes back to nothing, so what is below moves instead
// of jumping.
export function Collapse({ open, className, children }: CollapseProps) {
  return (
    <AnimatePresence initial={false}>
      {open && <Panel className={className}>{children}</Panel>}
    </AnimatePresence>
  );
}

function Panel({ className, children }: Omit<CollapseProps, "open">) {
  const leaving = useLeavingProps();
  return (
    <m.div
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: "auto", opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      transition={spring}
      className="overflow-hidden"
      {...leaving}
    >
      <div className={className}>{children}</div>
    </m.div>
  );
}
