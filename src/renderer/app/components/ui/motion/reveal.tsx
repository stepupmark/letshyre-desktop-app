import { m } from "motion/react";
import { useEffect, useState, type ComponentProps, type ReactNode } from "react";
import { fadeRise, stagger } from "@/lib/motion";

// Pages a candidate returns to often should not replay their entrance, so each entrance
// plays once per app run, by id.
const played = new Set<string>();

// True only the first time this id shows in this app run.
export const useFirstTime = (id: string): boolean => {
  const [first] = useState(() => !played.has(id));
  useEffect(() => {
    played.add(id);
  }, [id]);
  return first;
};

type RevealProps = ComponentProps<typeof m.div> & {
  id: string;
  // Seconds between children, and before the first.
  each?: number;
  wait?: number;
};

// Its RevealItem children rise in one after another.
export function Reveal({ id, each, wait, children, ...props }: RevealProps) {
  const first = useFirstTime(id);
  return (
    <m.div
      variants={stagger(each, wait)}
      initial={first ? "hidden" : false}
      animate="shown"
      {...props}
    >
      {children}
    </m.div>
  );
}

// The element it renders, so landmarks (header, aside) and list items keep their meaning.
const TAGS = { div: m.div, header: m.header, aside: m.aside, section: m.section, li: m.li };

export function RevealItem({
  as = "div",
  ...props
}: {
  as?: keyof typeof TAGS;
  className?: string;
  "aria-label"?: string;
  children?: ReactNode;
}) {
  const Tag = TAGS[as];
  return <Tag variants={fadeRise} {...props} />;
}
