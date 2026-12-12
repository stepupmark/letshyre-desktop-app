import { LoaderCircle } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { duration, easeOut } from "@/lib/motion";

// The busy icon inside a button; the button's own gap spaces it from the label.
export function Spinner({ show }: { show: boolean }) {
  return (
    <AnimatePresence initial={false}>
      {show && (
        <m.span
          aria-hidden
          className="flex"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: duration.base, ease: easeOut }}
        >
          <LoaderCircle className="animate-spin" />
        </m.span>
      )}
    </AnimatePresence>
  );
}
