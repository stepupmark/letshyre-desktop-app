import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { formatClock } from "@/lib/format-clock";
import type { Recording } from "../stores/identity-takes.store";
import { VoiceWaveform } from "./voice-waveform";

// The take's own waveform doubles as the progress bar. The recorder's duration is used because
// a MediaRecorder webm file reports no length of its own.
export function VoicePlayback({ recording }: { recording: Recording }) {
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

  const total = recording.durationMs;
  return (
    <div className="flex min-w-0 flex-1 items-center gap-4">
      <audio
        ref={audioRef}
        src={recording.url}
        preload="auto"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setPlayedMs(0);
        }}
      />
      <Button
        size="icon"
        className="size-10 shrink-0 rounded-full"
        aria-label={playing ? t("identity.pause") : t("identity.listenBack")}
        onClick={toggle}
      >
        {playing ? <Pause aria-hidden /> : <Play aria-hidden className="translate-x-px" />}
      </Button>
      <span className="flex shrink-0 items-center gap-2 text-sm font-medium">
        <span aria-hidden className="size-2 rounded-full bg-success" />
        {t("identity.voiceState.recorded")}
      </span>
      <VoiceWaveform samples={recording.waveform} mode="take" played={playedMs / total} />
      <span className="shrink-0 text-sm font-medium tabular-nums">
        {formatClock(Math.min(playedMs, total), { round: Math.floor })} / {formatClock(total)}
      </span>
    </div>
  );
}
