import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

// The stage at the start side and the sheet beside it; the stage sits on top in a narrow or
// cramped window.
export function StageLayout({
  stage,
  even = false,
  children,
}: {
  stage: ReactNode;
  even?: boolean;
  children: ReactNode;
}) {
  return (
    <main
      className={cn(
        "grid min-h-screen content-start bg-card md:not-cramped:content-stretch",
        even
          ? "md:not-cramped:grid-cols-2"
          : "md:not-cramped:grid-cols-[clamp(20rem,38%,34rem)_minmax(0,1fr)]",
      )}
    >
      {stage}
      {children}
    </main>
  );
}
