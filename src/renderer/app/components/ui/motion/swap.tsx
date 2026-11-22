import { AnimatePresence, m } from "motion/react";
import type { ComponentProps, ReactNode } from "react";
import { fadeRise, slide } from "@/lib/motion";
import { useLeavingProps } from "./leaving";

type SwapProps = {
  // What is showing; a new value plays the change.
  id: string | number;
  // 1 when moving forward through steps, -1 going back, 0 when the change has no direction.
  direction?: -1 | 0 | 1;
  className?: string;
  children: ReactNode;
};

const isRtl = () => document.documentElement.dir === "rtl";

// One stage replacing another: the old one leaves, then the new one arrives.
export function Swap({ id, direction = 0, className, children }: SwapProps) {
  const custom = direction * (isRtl() ? -1 : 1);
  return (
    <AnimatePresence mode="wait" initial={false} custom={custom}>
      <Stage key={id} custom={custom} variants={direction ? slide : fadeRise} className={className}>
        {children}
      </Stage>
    </AnimatePresence>
  );
}

function Stage(props: ComponentProps<typeof m.div>) {
  const leaving = useLeavingProps();
  return <m.div initial="hidden" animate="shown" exit="gone" {...leaving} {...props} />;
}
