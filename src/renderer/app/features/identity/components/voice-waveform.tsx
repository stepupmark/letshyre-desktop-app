import { cn } from "@/lib/cn";

const BARS = 48;
// 4px of the 44px track: as tall as a bar is wide, so silence reads as a row of dots.
const FLOOR = 0.1;

// The level meter's curve: quiet speech still shows, loud speech does not clip at once.
const height = (level: number) => Math.max(FLOOR, Math.min(1, Math.sqrt(level) * 1.6));

// The newest samples, right-aligned, so bars enter at the end while recording.
const tail = (samples: readonly number[]) =>
  Array.from({ length: BARS }, (_, index) => samples[samples.length - BARS + index] ?? 0);

// The whole take squeezed into the bars, each the loudest of its slice.
const squeeze = (samples: readonly number[]) =>
  Array.from({ length: BARS }, (_, index) => {
    const from = Math.floor((index * samples.length) / BARS);
    const to = Math.max(from + 1, Math.floor(((index + 1) * samples.length) / BARS));
    return Math.max(0, ...samples.slice(from, to));
  });

type VoiceWaveformProps = {
  samples: readonly number[];
  // "live" scrolls with the newest sample; "take" fits the whole recording.
  mode: "idle" | "live" | "take";
  // How much of the take has played, 0 to 1.
  played?: number;
};

export function VoiceWaveform({ samples, mode, played = 0 }: VoiceWaveformProps) {
  const bars = mode === "take" ? squeeze(samples) : mode === "live" ? tail(samples) : [];
  return (
    <div aria-hidden className="relative flex h-11 min-w-0 flex-1 items-center justify-between">
      {Array.from({ length: BARS }, (_, index) => (
        <span
          key={index}
          style={{ transform: `scaleY(${height(bars[index] ?? 0)})` }}
          className={cn(
            "h-full w-1 shrink-0 rounded-full transition-[transform,background-color] duration-(--duration-fast) ease-out motion-reduce:transition-none",
            mode === "live" && "bg-foreground",
            mode === "idle" && "bg-border",
            mode === "take" && (index / BARS < played ? "bg-foreground" : "bg-input/45"),
          )}
        />
      ))}
      {mode === "take" && (
        <span
          style={{ insetInlineStart: `${Math.min(1, played) * 100}%` }}
          className="absolute inset-y-0.5 w-0.5 rounded-full bg-foreground"
        />
      )}
    </div>
  );
}
