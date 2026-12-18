import { Pause, Play } from "lucide-react";
import { useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { formatClock } from "@/lib/format-clock";

const RATES = [1, 1.5] as const;

type AudioPlayerProps = { src: string; label: string; autoPlay?: boolean; onError: () => void };

export function AudioPlayer({ src, label, autoPlay, onError }: AudioPlayerProps) {
  const { t } = useTranslation();
  const ref = useRef<HTMLAudioElement>(null);
  const labelId = useId();
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  // Recorded webm often reports an infinite duration until it has played through.
  const [length, setLength] = useState(0);
  const [rate, setRate] = useState<(typeof RATES)[number]>(1);

  const readLength = (audio: HTMLAudioElement) =>
    setLength(Number.isFinite(audio.duration) ? audio.duration : 0);

  const toggle = () => {
    const audio = ref.current;
    if (!audio) return;
    if (audio.paused) void audio.play().catch(onError);
    else audio.pause();
  };

  const switchRate = () => {
    const next = rate === 1 ? 1.5 : 1;
    if (ref.current) ref.current.playbackRate = next;
    setRate(next);
  };

  return (
    <div className="flex w-full max-w-md items-center gap-3 rounded-lg border bg-card p-2 pe-3">
      <span id={labelId} className="sr-only">
        {label}
      </span>
      <audio
        ref={ref}
        src={src}
        autoPlay={autoPlay}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={(event) => {
          setPlaying(false);
          readLength(event.currentTarget);
        }}
        onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
        onLoadedMetadata={(event) => readLength(event.currentTarget)}
        onDurationChange={(event) => readLength(event.currentTarget)}
        onError={onError}
      />
      <Button
        size="icon"
        className="rounded-full"
        aria-label={playing ? t("scorecard.pause") : t("scorecard.play")}
        onClick={toggle}
      >
        {playing ? (
          <Pause aria-hidden className="fill-current" />
        ) : (
          <Play aria-hidden className="translate-x-px fill-current" />
        )}
      </Button>
      <Slider
        aria-labelledby={labelId}
        min={0}
        max={length || 1}
        step={0.1}
        value={[Math.min(time, length || 1)]}
        disabled={length === 0}
        onValueChange={(value) => {
          const next = Array.isArray(value) ? value[0] : value;
          if (ref.current && next !== undefined) ref.current.currentTime = next;
        }}
        className="min-w-0 flex-1"
      />
      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
        {formatClock(time * 1000, { round: Math.floor })}
        {length > 0 && ` / ${formatClock(length * 1000, { round: Math.floor })}`}
      </span>
      <Button
        variant="outline"
        size="sm"
        aria-label={t("scorecard.speed", { rate })}
        onClick={switchRate}
        className="min-w-12 tabular-nums"
      >
        {rate}×
      </Button>
    </div>
  );
}
