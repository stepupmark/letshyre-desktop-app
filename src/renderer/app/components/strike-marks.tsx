import { cn } from "@/lib/cn";
import { Fill } from "./motion";

export type StrikeTone = "clear" | "struck" | "final";

export const strikeTone = (count: number, max: number): StrikeTone =>
  count === 0 ? "clear" : count >= max - 1 ? "final" : "struck";

type StrikeMarksProps = { count: number; max: number; play?: boolean; className?: string };

// One mark per strike allowed; the newest fills when play is set.
export function StrikeMarks({ count, max, play = false, className }: StrikeMarksProps) {
  const tone = strikeTone(count, max);
  return (
    <span aria-hidden className={cn("flex gap-1", className)}>
      {Array.from({ length: Math.min(max, 10) }, (_, index) => (
        <Fill
          key={index}
          amount={index < count ? 1 : 0}
          play={play && index === count - 1}
          delay={play ? 0.15 : 0}
          className="h-3 w-5 rounded-sm border border-current"
          fillClassName={tone === "final" ? "bg-destructive" : "bg-warning"}
        />
      ))}
    </span>
  );
}
