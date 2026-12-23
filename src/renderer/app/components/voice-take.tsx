import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Voiceprint } from "@/components/voiceprint";
import { cn } from "@/lib/cn";
import { formatClock } from "@/lib/format-clock";

export type VoiceTakeData = { url: string; waveform: number[]; durationMs: number };

type VoicePanelProps = {
  size?: "stage" | "sheet" | undefined;
  print: ReactNode;
  children: ReactNode;
};

// One height through every state, so nothing jumps between recording and playback.
export function VoicePanel({ size = "stage", print, children }: VoicePanelProps) {
  return (
    <div
      className={cn(
        "flex w-full flex-col",
        size === "stage" ? "max-w-md gap-4 md:not-cramped:gap-6" : "gap-6",
      )}
    >
      <div
        className={size === "stage" ? "h-14 md:not-cramped:h-40 cramped:h-8" : "h-32 cramped:h-12"}
      >
        {print}
      </div>
      <div
        className={cn(
          "flex flex-wrap items-center gap-3",
          size === "stage" ? "min-h-9 text-sm" : "min-h-14",
        )}
      >
        {children}
      </div>
    </div>
  );
}

type VoiceTakeProps = Omit<VoicePanelProps, "print"> & { take: VoiceTakeData; bars?: number };

// The recorder's duration is used because a MediaRecorder webm file reports no length of its own.
export function VoiceTake({ take, bars, size, children }: VoiceTakeProps) {
  const { t } = useTranslation();
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [playedMs, setPlayedMs] = useState(0);

  // Follows the audio clock while it plays, so the bars fill smoothly rather than in steps.
  useEffect(() => {
    if (!playing) return undefined;
    let frame = 0;
    const follow = () => {
      setPlayedMs((audioRef.current?.currentTime ?? 0) * 1000);
      frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) void audio.play();
    else audio.pause();
  };

  const total = take.durationMs;
  return (
    <VoicePanel
      size={size}
      print={
        <Voiceprint
          samples={take.waveform}
          mode="take"
          played={playedMs / total}
          bars={bars}
          className="h-full"
        />
      }
    >
      <audio
        ref={audioRef}
        src={take.url}
        preload="auto"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setPlayedMs(0);
        }}
      />
      <Button
        size="icon-lg"
        className={cn("rounded-full", size === "sheet" && "size-14")}
        aria-label={playing ? t("identity.pause") : t("identity.listenBack")}
        onClick={toggle}
      >
        {playing ? (
          <Pause aria-hidden className="fill-current" />
        ) : (
          <Play aria-hidden className="translate-x-px fill-current" />
        )}
      </Button>
      <span className="me-auto font-figures font-medium">
        {formatClock(Math.min(playedMs, total), { round: Math.floor })} / {formatClock(total)}
      </span>
      {children}
    </VoicePanel>
  );
}
