import { cn } from "@/lib/cn";

export function ReadinessMeter({ done, ready }: { done: readonly boolean[]; ready: boolean }) {
  return (
    <span aria-hidden className="flex items-center gap-1.5">
      {done.map((isDone, index) => (
        <span key={index} className="h-1.5 w-7 overflow-hidden rounded-full bg-border">
          <span
            className={cn(
              "block size-full origin-left transition-[transform,background-color] duration-[360ms,260ms] ease-(--ease-out) rtl:origin-right",
              ready ? "bg-success" : "bg-brand",
              isDone ? "scale-x-100" : "scale-x-0",
            )}
          />
        </span>
      ))}
    </span>
  );
}
