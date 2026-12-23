import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type StageLayoutProps = {
  stage: ReactNode;
  split: "even" | "setup" | "interview";
  className?: string;
  children: ReactNode;
};

// The stage at the start side and the sheet beside it; the stage sits on top in a narrow or
// cramped window.
export function StageLayout({ stage, split, className, children }: StageLayoutProps) {
  return (
    <div
      className={cn(
        "grid min-h-dvh content-start bg-card md:not-cramped:content-stretch",
        split === "even" && "md:not-cramped:grid-cols-2",
        split === "setup" && "md:not-cramped:grid-cols-[clamp(20rem,38%,34rem)_minmax(0,1fr)]",
        split === "interview" && "md:not-cramped:grid-cols-[clamp(16rem,28%,22rem)_minmax(0,1fr)]",
        className,
      )}
    >
      {stage}
      {children}
    </div>
  );
}
