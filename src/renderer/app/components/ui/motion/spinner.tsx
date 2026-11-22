import { LoaderCircle } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { duration, easeOut } from "@/lib/motion";

// The busy icon inside a button. It opens room for itself instead of shoving the label over.
export function Spinner({ show }: { show: boolean }) {
  return (
    <AnimatePresence initial={false}>
      {show && (
        <m.span
          aria-hidden
          className="-me-2 flex overflow-hidden"
          initial={{ width: 0, opacity: 0 }}
          animate={{ width: "auto", opacity: 1 }}
          exit={{ width: 0, opacity: 0 }}
          transition={{ duration: duration.quick, ease: easeOut }}
        >
          <LoaderCircle className="me-2 animate-spin" />
        </m.span>
      )}
    </AnimatePresence>
  );
}
