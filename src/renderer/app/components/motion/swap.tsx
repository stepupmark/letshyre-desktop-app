import { AnimatePresence, m } from "motion/react";
import { useState, type ComponentProps, type ReactNode } from "react";
import { fadeRise, slide } from "@/lib/motion";
import { useFocusHeading } from "@/lib/use-focus-heading";
import { useLeavingProps } from "./leaving";

type SwapProps = {
  id: string | number;
  // 1 when moving forward through steps, -1 going back, 0 when the change has no direction.
  direction?: -1 | 0 | 1;
  className?: string;
  children: ReactNode;
};

const isRtl = () => document.documentElement.dir === "rtl";

export function Swap({ id, direction = 0, className, children }: SwapProps) {
  const custom = direction * (isRtl() ? -1 : 1);
  const [shown, setShown] = useState({ id, swapped: false });
  if (shown.id !== id) setShown({ id, swapped: true });
  return (
    <AnimatePresence mode="wait" initial={false} custom={custom}>
      <Stage
        key={id}
        custom={custom}
        variants={direction ? slide : fadeRise}
        className={className}
        refocus={shown.swapped}
      >
        {children}
      </Stage>
    </AnimatePresence>
  );
}

function Stage({ refocus, ...props }: ComponentProps<typeof m.div> & { refocus: boolean }) {
  const leaving = useLeavingProps();
  useFocusHeading(refocus);
  return <m.div initial="hidden" animate="shown" exit="gone" {...leaving} {...props} />;
}
