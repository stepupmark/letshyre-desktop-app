import type { ReactNode } from "react";

// The stage at the start side and the sheet beside it; the stage sits on top in a narrow or
// cramped window.
export function StageLayout({ stage, children }: { stage: ReactNode; children: ReactNode }) {
  return (
    <div className="grid min-h-dvh content-start bg-card md:not-cramped:grid-cols-2 md:not-cramped:content-stretch">
      {stage}
      {children}
    </div>
  );
}
