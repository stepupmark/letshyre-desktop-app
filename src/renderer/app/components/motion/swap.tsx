import { AnimatePresence, m } from "motion/react";
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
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

// The focused control left with the old stage, so focus goes to the heading, as on a new page.
function Stage({ refocus, ...props }: ComponentProps<typeof m.div> & { refocus: boolean }) {
  const leaving = useLeavingProps();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!refocus || document.activeElement !== document.body) return;
    const heading = ref.current?.querySelector("h1") ?? document.querySelector("main h1");
    if (!(heading instanceof HTMLElement)) return;
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }, [refocus]);
  return <m.div ref={ref} initial="hidden" animate="shown" exit="gone" {...leaving} {...props} />;
}
