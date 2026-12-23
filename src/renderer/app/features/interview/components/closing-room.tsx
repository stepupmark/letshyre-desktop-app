import type { ComponentProps, ReactNode } from "react";
import { useFirstTime } from "@/components/motion";
import { RoomPlan } from "@/components/room-plan";
import { cn } from "@/lib/cn";

type ClosingRoomProps = { parts: ComponentProps<typeof RoomPlan>["parts"]; children: ReactNode };

// The stage closes over the window once, whichever ending screen comes first.
export function ClosingRoom({ parts = {}, children }: ClosingRoomProps) {
  const first = useFirstTime("closing-room");
  return (
    <div
      className={cn(
        "grid min-h-dvh place-items-center bg-surface-tint px-6 py-10 cramped:py-5",
        first && "animate-stage-close",
      )}
    >
      <div className="grid w-full max-w-4xl items-center gap-x-14 gap-y-8 md:not-cramped:grid-cols-[2fr_3fr]">
        <RoomPlan parts={parts} className="mx-auto max-w-80 cramped:hidden" />
        <div className="flex min-w-0 flex-col items-start gap-6">{children}</div>
      </div>
    </div>
  );
}
