import type { ReactNode } from "react";
import { Panel } from "@/components/panel";

// Whichever screen follows the last question, in one place so it never jumps.
export function EndingPanel({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-background px-6 py-10 cramped:py-5">
      <Panel className="flex w-full max-w-120 flex-col p-9 short:p-7">{children}</Panel>
    </div>
  );
}
