import { cn } from "@/lib/cn";

// About as tall as a bar is wide, so silence reads as a row of dots.
const FLOOR = 0.03;

// The level meter's curve: quiet speech still shows, loud speech does not clip at once.
const height = (level: number) => Math.max(FLOOR, Math.min(1, Math.sqrt(level) * 1.6));

// The newest samples, right-aligned, so bars enter at the end while recording.
const tail = (samples: readonly number[], bars: number) =>
  Array.from({ length: bars }, (_, index) => samples[samples.length - bars + index] ?? 0);

// The whole take squeezed into the bars, each the loudest of its slice.
const squeeze = (samples: readonly number[], bars: number) =>
  Array.from({ length: bars }, (_, index) => {
    const from = Math.floor((index * samples.length) / bars);
    const to = Math.max(from + 1, Math.floor(((index + 1) * samples.length) / bars));
    return Math.max(0, ...samples.slice(from, to));
  });

type VoiceprintProps = {
  samples: readonly number[];
  // "live" scrolls with the newest sample; "take" fits the whole recording.
  mode: "idle" | "live" | "take";
  // How much of the take has played, 0 to 1.
  played?: number;
  bars?: number | undefined;
  className?: string;
};

export function Voiceprint({ samples, mode, played = 0, bars = 48, className }: VoiceprintProps) {
  const levels =
    mode === "take" ? squeeze(samples, bars) : mode === "live" ? tail(samples, bars) : [];
  return (
    <div aria-hidden className={cn("flex w-full min-w-0 items-center justify-between", className)}>
      {Array.from({ length: bars }, (_, index) => (
        <span
          key={index}
          style={{ transform: `scaleY(${height(levels[index] ?? 0)})` }}
          className={cn(
            "h-full w-1 shrink-0 rounded-full transition-[transform,background-color] duration-(--duration-fast) ease-out motion-reduce:transition-none",
            mode === "live" || (mode === "take" && index / bars < played)
              ? "bg-brand"
              : "bg-brand/35",
          )}
        />
      ))}
    </div>
  );
}
