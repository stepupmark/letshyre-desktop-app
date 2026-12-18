import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";

export type WaveState = "idle" | "recording" | "recorded";

const BARS = Array.from({ length: 28 }, (_, index) => 0.3 + ((index * 19) % 34) / 48);

// While recording the bars follow the microphone's real level; otherwise they stay still.
export function VoiceWave({ state, level }: { state: WaveState; level: number }) {
  const { t } = useTranslation("questions");
  const percent = Math.min(100, Math.round(Math.sqrt(level) * 100));
  const live = state === "recording";
  const meter = live
    ? {
        role: "meter",
        "aria-label": t("voice.inputLevel"),
        "aria-valuemin": 0,
        "aria-valuemax": 100,
        "aria-valuenow": percent,
      }
    : { "aria-hidden": true };

  return (
    <div {...meter} className="flex h-16 w-full max-w-md items-center justify-center gap-1">
      {BARS.map((height, index) => (
        <span
          key={index}
          className={cn(
            "h-full w-1 rounded-full transition-[transform,background-color] duration-(--duration-fast) motion-reduce:transition-none",
            state === "recording" && "bg-brand",
            state === "recorded" && "bg-muted-foreground",
            state === "idle" && "bg-border",
          )}
          style={{
            transform: `scaleY(${
              state === "idle"
                ? 0.16
                : state === "recorded"
                  ? height
                  : Math.max(0.12, height * Math.min(1, percent / 70))
            })`,
          }}
        />
      ))}
    </div>
  );
}
