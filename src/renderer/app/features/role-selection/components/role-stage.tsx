import { AnimatePresence, m } from "motion/react";
import type { ReactNode } from "react";
import { useLeavingProps } from "@/components/motion";
import { duration, easeOut } from "@/lib/motion";

type RoleStageProps = {
  role: string;
  skills: readonly string[];
  // The sheet already says the same thing, so screen readers skip this copy.
  echo?: boolean;
  titleId?: string;
  children?: ReactNode;
};

export function RoleStage({ role, skills, echo = false, titleId, children }: RoleStageProps) {
  return (
    <section
      aria-hidden={echo || undefined}
      aria-labelledby={titleId}
      className="@container flex w-full flex-col gap-4"
    >
      <h2
        id={titleId}
        className="line-clamp-4 text-heading wrap-anywhere md:not-cramped:text-display"
      >
        {role}
      </h2>
      {skills.length > 0 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-base text-muted-foreground md:not-cramped:flex-col">
          <AnimatePresence initial={false}>
            {skills.map((skill) => (
              <Skill key={skill}>{skill}</Skill>
            ))}
          </AnimatePresence>
        </ul>
      )}
      {children}
    </section>
  );
}

function Skill({ children }: { children: ReactNode }) {
  const leaving = useLeavingProps();
  return (
    <m.li
      layout="position"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: duration.fast } }}
      transition={{ duration: duration.base, ease: easeOut }}
      {...leaving}
      className="wrap-anywhere"
    >
      {children}
    </m.li>
  );
}
