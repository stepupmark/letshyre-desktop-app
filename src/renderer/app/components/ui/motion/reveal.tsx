import { m } from "motion/react";
import { useEffect, useState, type ComponentProps } from "react";
import { fadeRise, stagger } from "@/lib/motion";

// Pages a candidate returns to often should not replay their entrance, so each Reveal plays
// once per app run, by id.
const played = new Set<string>();

type RevealProps = ComponentProps<typeof m.div> & {
  id: string;
  // Seconds between children.
  each?: number;
};

// Its RevealItem children rise in one after another.
export function Reveal({ id, each, children, ...props }: RevealProps) {
  const [first] = useState(() => !played.has(id));
  useEffect(() => {
    played.add(id);
  }, [id]);

  return (
    <m.div variants={stagger(each)} initial={first ? "hidden" : false} animate="shown" {...props}>
      {children}
    </m.div>
  );
}

export function RevealItem(props: ComponentProps<typeof m.div>) {
  return <m.div variants={fadeRise} {...props} />;
}
