import { AnimatePresence, m } from "motion/react";
import type { CheckId, Verdict } from "@shared/policy/scan.schema";
import { RoomPlan, type PartState } from "@/components/room-plan";
import { useLeavingProps } from "@/components/motion";
import { duration, easeIn, easeOut } from "@/lib/motion";
import type { AppIssue } from "../lib/build-issues";

type ScannedPart = "screen" | "display" | "network" | "computer";

const PART: Record<CheckId, ScannedPart> = {
  hdmi: "display",
  meeting: "screen",
  screen: "screen",
  browser: "screen",
  ai: "screen",
  wireless: "network",
  deep: "computer",
};

const RANK: PartState[] = ["idle", "passed", "warning", "fault"];
const STATE = { pass: "passed", unverified: "warning", fail: "fault" } as const;

// The worst verdict of the checks about each part.
const partsOf = (verdicts: readonly Verdict[]) => {
  const parts: Partial<Record<ScannedPart, PartState>> = {};
  for (const { id, status } of verdicts) {
    const next = STATE[status];
    const held = parts[PART[id]] ?? "idle";
    if (RANK.indexOf(next) > RANK.indexOf(held)) parts[PART[id]] = next;
  }
  return parts;
};

// As many windows as fit the drawn monitor; the list beside it names every app.
const SHOWN = 3;

type SecurityStageProps = {
  verdicts: readonly Verdict[];
  open: readonly AppIssue[];
  scanning: boolean;
};

export function SecurityStage({ verdicts, open, scanning }: SecurityStageProps) {
  return (
    <RoomPlan
      className="hidden md:not-cramped:block"
      parts={partsOf(verdicts)}
      scanning={scanning}
      screen={
        <div className="flex h-full flex-col justify-center gap-1 px-1.5">
          <AnimatePresence initial={false}>
            {open.slice(0, SHOWN).map((app) => (
              <AppOnScreen key={app.key} name={app.name} />
            ))}
          </AnimatePresence>
        </div>
      }
    />
  );
}

function AppOnScreen({ name }: { name: string }) {
  const leaving = useLeavingProps();
  return (
    <m.p
      layout="position"
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{
        opacity: 0,
        scale: 0.96,
        transition: { duration: duration.base, ease: easeIn },
      }}
      transition={{ duration: duration.base, ease: easeOut }}
      {...leaving}
      className="truncate rounded-sm border border-destructive bg-card px-1.5 text-xs text-destructive"
    >
      {name}
    </m.p>
  );
}
