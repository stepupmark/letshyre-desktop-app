import type { ReactNode } from "react";
import { PageTitle } from "@/components/page-title";
import { RoomPlan } from "@/components/room-plan";
import { cn } from "@/lib/cn";

type OpeningRoomProps = { title: string; note: string; arrive?: boolean; children?: ReactNode };

// Shown by both windows while the interview opens, so one hands over to the other unseen.
export function OpeningRoom({ title, note, arrive = false, children }: OpeningRoomProps) {
  return (
    <div className="grid min-h-dvh place-items-center content-center gap-8 bg-surface-tint px-6 py-8">
      <RoomPlan className={cn("max-w-88 cramped:max-w-40", arrive && "animate-door-plan")} />
      <div className="flex max-w-md flex-col items-center gap-2 text-center" role="status">
        <PageTitle size="notice">{title}</PageTitle>
        <p className="text-muted-foreground">{note}</p>
      </div>
      {children}
    </div>
  );
}
