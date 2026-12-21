import { cn } from "@/lib/cn";

export function ReadinessMeter({ done }: { done: readonly boolean[] }) {
  return (
    <span aria-hidden className="flex items-center gap-1.5">
      {done.map((isDone, index) => (
        <span key={index} className="h-1.5 w-7 overflow-hidden rounded-full bg-input">
          <span
            className={cn(
              "block size-full origin-left bg-brand transition-transform duration-(--duration-slow) ease-out rtl:origin-right",
              isDone ? "scale-x-100" : "scale-x-0",
            )}
          />
        </span>
      ))}
    </span>
  );
}
