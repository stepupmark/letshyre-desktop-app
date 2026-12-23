import { RoomPlan } from "@/components/room-plan";
import { cn } from "@/lib/cn";
import { DO_RULES, STRIKE_RULES } from "./rule-parts";

const MARKS = [
  ...DO_RULES.map((rule) => ({ ...rule, tone: "do" as const })),
  ...STRIKE_RULES.map((rule) => ({ ...rule, tone: "strike" as const })),
];

// The same icons as the lists, each where its rule applies.
export function RulesStage() {
  return (
    <div aria-hidden className="relative hidden w-full max-w-md md:not-cramped:block">
      <RoomPlan />
      {MARKS.map(({ key, tone, icon: Icon, at: [x, y] }) => (
        <span
          key={`${tone}-${key}`}
          style={{ insetInlineStart: `${x}%`, top: `${y}%` }}
          className={cn(
            "absolute grid size-7 -translate-1/2 place-items-center rounded-full border bg-card rtl:translate-x-1/2",
            tone === "do"
              ? "border-brand/40 text-brand-text"
              : "border-destructive-border text-destructive",
          )}
        >
          <Icon className="size-4" />
        </span>
      ))}
    </div>
  );
}
