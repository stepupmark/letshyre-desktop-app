import type { ReactNode } from "react";

export function StageLayout({ stage, children }: { stage: ReactNode; children: ReactNode }) {
  return (
    <div className="grid min-h-dvh content-start bg-card md:not-cramped:grid-cols-2 md:not-cramped:content-stretch">
      {stage}
      {children}
    </div>
  );
}
