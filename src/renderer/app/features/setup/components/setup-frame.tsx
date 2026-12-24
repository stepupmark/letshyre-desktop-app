import type { ReactNode } from "react";
import type { SessionStep } from "@shared/session/session-machine";
import { SetupBar } from "./setup-bar";

type SetupFrameProps = { step: SessionStep; practice: boolean; children: ReactNode };

export function SetupFrame({ step, practice, children }: SetupFrameProps) {
  return (
    <div data-setup className="flex min-h-dvh flex-col">
      <SetupBar step={step} practice={practice} />
      <main className="flex min-w-0 flex-1 flex-col">{children}</main>
    </div>
  );
}
